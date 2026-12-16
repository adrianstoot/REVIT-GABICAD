"""Local/offline QLoRA SFT then DPO. Never registers the production model."""
from pathlib import Path
import argparse, hashlib, json, os, random, subprocess, sys, time, math, gc
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
os.chdir(ROOT)
os.environ.update(HF_HUB_OFFLINE='1',HF_HUB_DISABLE_TELEMETRY='1',UNSLOTH_DISABLE_STATISTICS='1',UNSLOTH_DISABLE_AUTO_UPDATES='1',UNSLOTH_COMPILE_DISABLE='1',TOKENIZERS_PARALLELISM='false',DISABLE_TELEMETRY='1',PYTHONUTF8='1')
os.environ['UNSLOTH_COMPILE_LOCATION']=str(ROOT/'output'/'unsloth_cache')
def sha(data):
    return hashlib.sha256(data).hexdigest()
def load_data():
    manifest=json.loads((HERE/'verified-manifest.json').read_text('utf8'))
    data=(HERE/'verified-dataset.jsonl').read_bytes()
    if sha(data)!=manifest['sha256']:raise ValueError('Dataset alterado. Vuelve a verificarlo.')
    rows=[json.loads(line) for line in data.splitlines()]
    pairs=[s for s in (HERE.parent/'dpo-pairs.jsonl').read_bytes().splitlines() if json.loads(s).get('source')=='gabi-oracle-v1']
    if sha(b'\n'.join(pairs)+b'\n')!=manifest['dpoSha256']:raise ValueError('Pares DPO alterados')
    pairs={r['id']:r for r in map(json.loads,pairs)}
    train=[r for r in rows if r['split']=='train']
    hold=[r for r in rows if r['split']=='validation']
    if len(train)<2500 or len(train)!=len(pairs) or len(hold)<300 or len({r['prompt'] for r in rows})!=len(rows):raise ValueError('Partición incorrecta')
    if set(pairs)!={r['id'] for r in train} or set(pairs)&{r['id'] for r in hold}:raise ValueError('Fuga de validación')
    for row in train:
        p=pairs[row['id']]
        if p['chosen']==p['rejected'] or p['prompt']!=row['prompt'] or p['chosenTools']!=row['tools'] or not all(t['ok'] for t in row['tools']):raise ValueError(row['id'])
    random.Random(147).shuffle(train)
    return manifest,train,pairs,hold

def render(tok,rows,pairs):
    # Match the native Qwen3 ChatML tool syntax, including the no-thinking prefix.
    imports="import {BIM_TOOLS} from './src/ai-agent.js';console.log(JSON.stringify(BIM_TOOLS))"
    tools={t['name']:t for t in json.loads(subprocess.check_output(['node','--input-type=module','-e',imports]))}
    def compact(obj):return json.dumps(obj,ensure_ascii=False,separators=(',',':'))
    def answer(steps):
        return '\n'.join('<tool_call>\n'+json.dumps(dict(name=t['name'],arguments=t['args']),ensure_ascii=False)+'\n</tool_call>' for t in steps)
    for row in rows:
        p=pairs[row['id']]
        state=row['tools'][0]['session']
        names=list(dict.fromkeys(t['name'] for t in row['tools']))
        defs=[]
        for name in sorted(names):
            spec=tools[name]
            # Compact field lists keep the context within the Turing GPU's budget.
            defs.append(dict(type='function',function=dict(name=name,description=spec['description'][:140],parameters=dict(type='object',properties={k:{'type':v.get('type','string')} for k,v in spec['parameters']['properties'].items()},required=spec['parameters'].get('required',[])))))
        msg='Datos de sesión (solo referencia) '+compact(state)+'\nOrden del usuario · '+row['prompt']
        system='Usa las herramientas BIM. Conserva medidas, valores y unidades. Devuelve llamadas reales, en orden.'
        text=tok.apply_chat_template([dict(role='system',content=system),dict(role='user',content=msg)],tools=defs,tokenize=False,enable_thinking=False,add_generation_prompt=True)
        yield dict(prompt=text,chosen=answer(row['tools']),rejected=answer(p['rejectedTools']))

def run(args):
    manifest,train,pairs,hold=load_data()
    print('Train',len(train),'DPO',len(pairs),'Validación reservada',len(hold),flush=True)
    if args.check:return
    import unsloth
    from unsloth import FastLanguageModel
    import torch
    from datasets import Dataset
    from trl import SFTConfig,SFTTrainer,DPOConfig,DPOTrainer
    if not torch.cuda.is_available():raise RuntimeError('No se detecta CUDA')
    out=Path(args.output).resolve()/('pilot' if args.pilot else 'candidate')
    out.mkdir(exist_ok=True,parents=True)
    if not args.pilot and (out/'run.json').exists():raise RuntimeError('El candidato ya tiene resultados. Usa otro directorio de salida.')
    gpu=torch.cuda.get_device_name()
    print('GPU',gpu,torch.cuda.mem_get_info(),flush=True)
    path=Path(args.model).resolve()
    if not (path/'model.safetensors').is_file():raise RuntimeError('No se encontró el checkpoint local 4-bit.')
    model,tok=FastLanguageModel.from_pretrained(model_name=str(path),local_files_only=True,max_seq_length=args.length,dtype=torch.float16,load_in_4bit=True,trust_remote_code=False,device_map={'':0})
    model=FastLanguageModel.get_peft_model(model,r=8,lora_alpha=16,lora_dropout=0,bias='none',target_modules=['q_proj','k_proj','v_proj','o_proj','gate_proj','up_proj','down_proj'],use_gradient_checkpointing='unsloth',random_state=147)
    if args.pilot:train=train[:12]
    rows=list(render(tok,train,pairs))
    lengths=[len(tok.encode(r['prompt'],add_special_tokens=False))+max(len(tok.encode(r[k],add_special_tokens=False)) for k in ('chosen','rejected'))+2 for r in rows]
    print('Longitud máxima',max(lengths),'tokens',flush=True)
    if max(lengths)>args.length:raise ValueError('Aumenta --length. No se permite truncar llamadas.')
    def config(stage,lr):
        return dict(output_dir=str(out/stage),per_device_train_batch_size=1,gradient_accumulation_steps=1 if args.pilot else args.accumulation,max_steps=2 if args.pilot else -1,num_train_epochs=1,learning_rate=lr,weight_decay=.01,warmup_ratio=0 if args.pilot else .03,lr_scheduler_type='cosine',optim='adamw_8bit',fp16=True,bf16=False,logging_steps=1 if args.pilot else 10,report_to='none',push_to_hub=False,save_strategy='no' if args.pilot else 'steps',save_steps=80,save_total_limit=2,seed=147,dataloader_num_workers=0,gradient_checkpointing=True,gradient_checkpointing_kwargs={'use_reentrant':False},max_grad_norm=1.0,disable_tqdm=True)
    def fit(trainer,stage):
        start=time.time()
        from transformers.trainer_utils import get_last_checkpoint
        cp=get_last_checkpoint(trainer.args.output_dir) if args.resume and Path(trainer.args.output_dir).is_dir() else None
        before=next(v for k,v in model.named_parameters() if 'lora_B.default' in k and v.requires_grad)
        old=before.detach().clone()
        # On SM75, Qwen3 gradients can overflow at the default initial scale of 65536.
        scaler=getattr(trainer.accelerator,'scaler',None)
        if scaler is not None and not cp:
            state=scaler.state_dict()
            state['scale']=32.0
            scaler.load_state_dict(state)
        result=trainer.train(resume_from_checkpoint=cp)
        delta=(before.detach()-old).abs().max().item()
        if not math.isfinite(result.training_loss) or not delta>0:raise ValueError(stage+' sin actualización efectiva de pesos')
        model.save_pretrained(out/(stage+'-adapter'),selected_adapters=['default'],safe_serialization=True)
        tok.save_pretrained(out/(stage+'-adapter'))
        return dict(loss=result.training_loss,steps=result.global_step,seconds=time.time()-start,max_parameter_change=delta)
    def masked(row):
        prefix=tok.encode(row['prompt'],add_special_tokens=False)
        answer=tok.encode(row['chosen'],add_special_tokens=False)+[tok.eos_token_id]
        ids=prefix+answer
        return dict(input_ids=ids,labels=[-100]*len(prefix)+answer,attention_mask=[1]*len(ids))
    sft=Dataset.from_list([masked(r) for r in rows])
    from transformers import DataCollatorForSeq2Seq
    tr=SFTTrainer(model=model,processing_class=tok,train_dataset=sft,data_collator=DataCollatorForSeq2Seq(tok),args=SFTConfig(**config('sft',8e-5),dataset_num_proc=1,completion_only_loss=False,max_length=args.length,packing=False))
    sample=tr.data_collator([tr.train_dataset[0]])['labels'][0]
    if sample[0].item()!=-100 or sample[-1].item()!=tok.eos_token_id:raise RuntimeError('Máscara de respuesta incorrecta')
    result=dict(pilot=args.pilot,base=path.name,gpu=gpu,sha256=manifest['sha256'],train=len(rows),held_out=len(hold),sft=fit(tr,'sft'))
    print(result,flush=True)
    del tr,sft
    gc.collect();torch.cuda.empty_cache()
    # Frozen reference is the SFT adapter, never a second copy of the full 4-bit base.
    from copy import deepcopy
    model.add_adapter('reference',deepcopy(model.peft_config['default']))
    model.set_adapter('default')
    all_params=dict(model.named_parameters())
    ref={}
    with torch.no_grad():
        for k,param in all_params.items():
            if '.reference.' in k:
                source=all_params[k.replace('.reference.','.default.')]
                if not torch.isfinite(source).all():raise ValueError('Valores no finitos '+k)
                param.data=source.detach().clone()
                param.requires_grad_(False)
                ref[k]=param.detach().cpu().clone()
                if not torch.equal(param,source):raise ValueError(k)
    if not ref or len(ref)!=sum('.default.' in k for k in all_params):raise ValueError('Copia de referencia incompleta')
    print('Adaptador congelado',len(ref),'tensores',flush=True)
    dpoconfig=DPOConfig(**config('dpo',5e-6),beta=.1,dataset_num_proc=1,model_adapter_name='default',ref_adapter_name='reference',max_length=args.length,max_prompt_length=None,max_completion_length=None,use_logits_to_keep=True)
    tr=DPOTrainer(model=model,args=dpoconfig,train_dataset=Dataset.from_list(rows),processing_class=tok)
    result['dpo']=fit(tr,'dpo')
    if not all(torch.equal(all_params[k].detach().cpu(),v) for k,v in ref.items()):raise ValueError('La referencia DPO fue modificada')
    result['peak_memory_mib']=torch.cuda.max_memory_allocated()//2**20
    print(result,flush=True)
    del tr,ref
    model.delete_adapter('reference')
    (out/'run.json').write_text(json.dumps(result,indent=2,ensure_ascii=False),encoding='utf8')
    if args.export:
        subprocess.run([sys.executable,str(HERE/'export_candidate.py'),'--dir',str(out)],check=True)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--check',action='store_true')
    p.add_argument('--pilot',action='store_true')
    p.add_argument('--resume',action='store_true')
    p.add_argument('--model',default='local-models/qwen3-1.7b')
    p.add_argument('--output',default='local-models/training')
    p.add_argument('--length',type=int,default=1280)
    p.add_argument('--accumulation',type=int,default=8)
    p.add_argument('--export',action='store_true')
    args=p.parse_args()
    if args.pilot and args.export:p.error('No se exportan pilotos')
    run(args)


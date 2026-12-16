"""Merge the frozen DPO result on CPU, quantize with the local llama.cpp build and register a lab-only tag."""
import os,sys,subprocess,hashlib,json,argparse
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
os.environ.update(HF_HUB_OFFLINE='1',HF_HUB_DISABLE_TELEMETRY='1',TRANSFORMERS_OFFLINE='1')
def digest(file):
    with file.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def export(out,base,tools):
    info=json.loads((out/'run.json').read_text('utf8'))
    manifest=json.loads((ROOT/'ai/training/verified-manifest.json').read_text('utf8'))
    if info.get('pilot') is not False or info['train']!=manifest['train'] or info['sha256']!=manifest['sha256'] or min(info[s]['max_parameter_change'] for s in ('sft','dpo'))<=0:raise ValueError('Faltan datos de entrenamiento completos.')
    if info.get('candidate'):raise ValueError('Ya hay un candidato registrado.')
    import torch
    from transformers import AutoModelForCausalLM,AutoTokenizer
    from peft import PeftModel
    torch.set_num_threads(min(os.cpu_count() or 2,6))
    fp=tools/'llama.cpp-b7999/convert_hf_to_gguf.py'
    quant=tools/'bin'/('llama-quantize.exe' if os.name=='nt' else 'llama-quantize')
    if not fp.exists() or not quant.exists():raise FileNotFoundError('Faltan las herramientas de conversión de llama.cpp.')
    adapter=out/'dpo-adapter'
    tok=AutoTokenizer.from_pretrained(adapter,local_files_only=True)
    reference=AutoTokenizer.from_pretrained(base,local_files_only=True)
    if reference.get_vocab()!=tok.get_vocab():raise RuntimeError('El vocabulario del modelo FP no coincide con el de entrenamiento.')
    model=AutoModelForCausalLM.from_pretrained(base,torch_dtype=torch.float16,device_map={'':'cpu'},local_files_only=True,trust_remote_code=False)
    if model.config.model_type!='qwen3' or model.config.hidden_size!=2048:raise RuntimeError('Se requiere Qwen3 1.7B original.')
    merged=PeftModel.from_pretrained(model,adapter,local_files_only=True).merge_and_unload(safe_merge=True)
    target=out/'merged'
    merged.save_pretrained(target,safe_serialization=True)
    tok.save_pretrained(target)
    del model,merged
    raw=out/'gabi-f16.gguf'
    gguf=out/'gabi-Q4_K_M.gguf'
    subprocess.run([sys.executable,str(fp),str(target),'--outfile',str(raw),'--outtype','f16'],check=True)
    subprocess.run([str(quant),str(raw),str(gguf),'Q4_K_M','4'],check=True)
    if not 500000000<gguf.stat().st_size<2000000000:raise ValueError('Tamaño GGUF inesperado.')
    with gguf.open('rb') as f:
        if f.read(4)!=b'GGUF':raise ValueError('Formato GGUF incorrecto.')
    info['gguf_sha256']=digest(gguf)
    tag='gabi-lab:'+info['gguf_sha256'][:16]
    (out/'Modelfile').write_text('FROM ./gabi-Q4_K_M.gguf\nPARAMETER num_ctx 8192\nPARAMETER temperature 0.1\n',encoding='utf8')
    subprocess.run(['ollama','create',tag,'-f','Modelfile'],cwd=out,check=True)
    info.update(candidate=tag,gguf=gguf.name,adapter_sha256=digest(adapter/'adapter_model.safetensors'),quantization='Q4_K_M')
    (out/'run.json').write_text(json.dumps(info,indent=2,ensure_ascii=False),encoding='utf8')
    print('Candidato local',tag,'sin promoción.')
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--dir',type=Path,default=ROOT/'local-models/training/candidate')
    p.add_argument('--base',type=Path,default=ROOT/'local-models/qwen3-1.7b-fp')
    p.add_argument('--llama',type=Path,default=ROOT/'local-models/llama-b7999')
    a=p.parse_args()
    export(a.dir.resolve(),a.base.resolve(),a.llama.resolve())

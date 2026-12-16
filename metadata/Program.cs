using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;
using System.Text.Json;
using System.Reflection;
var enums = new Dictionary<string, SortedDictionary<string,long>>();
var types = new SortedDictionary<string, object>();
foreach (var file in args) {
 using var stream=File.OpenRead(file);
 using var pe=new PEReader(stream);
 var r=pe.GetMetadataReader();
 Console.WriteLine($"{Path.GetFileName(file)} {r.GetAssemblyDefinition().Version}");
 foreach(var handle in r.TypeDefinitions){
  var t=r.GetTypeDefinition(handle);
  if(!t.Attributes.HasFlag(TypeAttributes.Public))continue;
  var name=r.GetString(t.Name);
  var ns=r.GetString(t.Namespace);
  if(!ns.StartsWith("Autodesk.Revit."))continue;
  var members=new SortedDictionary<string,long>();
  foreach(var field in t.GetFields()){
   var def=r.GetFieldDefinition(field);
   if(!def.Attributes.HasFlag(FieldAttributes.Literal)||def.GetDefaultValue().IsNil)continue;
   var c=r.GetConstant(def.GetDefaultValue());
   if(c.TypeCode==ConstantTypeCode.Int64)members[r.GetString(def.Name)]=r.GetBlobReader(c.Value).ReadInt64();
   if(c.TypeCode==ConstantTypeCode.Int32)members[r.GetString(def.Name)]=r.GetBlobReader(c.Value).ReadInt32();
  }
  if(members.Count>0)enums[ns+"."+name]=members;
  var methods=t.GetMethods().Select(r.GetMethodDefinition).Where(m=>(m.Attributes&MethodAttributes.MemberAccessMask)==MethodAttributes.Public&&!m.Attributes.HasFlag(MethodAttributes.SpecialName)).Select(m=>r.GetString(m.Name)).Distinct().Order().ToArray();
  var properties=t.GetProperties().Select(p=>r.GetString(r.GetPropertyDefinition(p).Name)).Distinct().Order().ToArray();
  types[ns+"."+name]=new{methods,properties};
 }
}
Console.WriteLine($"{types.Count} public types and {enums.Count} enums");
File.WriteAllText("metadata/api-types.json",JsonSerializer.Serialize(types));
File.WriteAllText("metadata/api-enums.json",JsonSerializer.Serialize(enums));
foreach(string name in new[]{"PostableCommand","BuiltInCategory","BuiltInParameter"}){
 var entry=enums.First(t=>t.Key.EndsWith("."+name));
 Console.WriteLine($"{entry.Key}: {entry.Value.Count}");
 File.WriteAllText("metadata/"+name+".json",JsonSerializer.Serialize(entry.Value));
}

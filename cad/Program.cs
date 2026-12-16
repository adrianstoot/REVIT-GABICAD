using System.Text;
using System.Text.Json;
using ACadSharp;
using ACadSharp.IO;

// No file names or application commands cross the local service boundary.
Encoding.RegisterProvider(CodePagesEncodingProvider.Instance);
Console.InputEncoding = Console.OutputEncoding = new UTF8Encoding(false);
try {
    using var req = JsonDocument.Parse(Console.OpenStandardInput());
    var root = req.RootElement;
    var action = root.GetProperty("action").GetString();
    if (action is not ("dwg" or "dxf" or "read")) throw new InvalidDataException("Operación CAD desconocida.");
    bool read = action == "read";
    byte[] data = read ? root.GetProperty("data").GetBytesFromBase64()
                       : Encoding.UTF8.GetBytes(root.GetProperty("data").GetString() ?? "");
    if (data.Length < 16 || data.Length > 64000000) throw new InvalidDataException("Tamaño CAD fuera del intervalo admitido.");
    if (read && !data.AsSpan().StartsWith("AC10"u8)) throw new InvalidDataException("Cabecera DWG incorrecta.");
    using var source = new MemoryStream(data);
    using var dest = new MemoryStream();
    CadDocument doc = read ? DwgReader.Read(source) : DxfReader.Read(source);
    if (!read) doc.CreateDefaults();
    if (read) {
        // Expand model-space block inserts with each instance's transform. Limit cycles and amplification.
        for (int level = 0; level <= 12; level++) {
            var inserts = doc.Entities.OfType<ACadSharp.Entities.Insert>().ToArray();
            if (inserts.Length == 0) break;
            if (level == 12) throw new InvalidDataException("Los bloques CAD superan 12 niveles.");
            foreach (var ins in inserts) {
                if (ins.Block == null || doc.Entities.Count + ins.Block.Entities.Count > 200000)
                    throw new InvalidDataException("El bloque no está disponible o supera el límite local de entidades.");
                var expanded = ins.Explode().ToArray();
                if (expanded.Length == 0) continue;
                foreach (var item in expanded) {
                    if (item.Layer.Name == "0") item.Layer = ins.Layer;
                    doc.Entities.Add(item);
                }
                doc.Entities.Remove(ins);
            }
        }
    }
    if (!doc.Entities.Any()) throw new InvalidDataException("El modelo CAD está vacío.");
    var stats = doc.Entities.GroupBy(e => e.ObjectName).ToDictionary(g => g.Key, g => g.Count());
    if (!read && doc.Header.VersionString != "AC1032") throw new InvalidDataException("Se requiere DXF R2018.");
    if (action == "dwg") DwgWriter.Write(dest, doc);
    else DxfWriter.Write(dest, doc, false);
    var result = dest.ToArray();
    if (action == "dwg") {
        if (!result.AsSpan().StartsWith("AC1032"u8)) throw new InvalidDataException("La versión DWG no es R2018.");
        using var check = new MemoryStream(result);
        var saved = DwgReader.Read(check);
        var roundTrip = saved.Entities.GroupBy(e => e.ObjectName).ToDictionary(g => g.Key, g => g.Count());
        if (!stats.OrderBy(p => p.Key).SequenceEqual(roundTrip.OrderBy(p => p.Key)) || saved.Header.InsUnits != doc.Header.InsUnits)
            throw new InvalidDataException("La verificación del DWG detectó cambios en entidades o unidades.");
    }
    Console.Write(JsonSerializer.Serialize(new {ok=true, stats, units=doc.Header.InsUnits.ToString(), version=doc.Header.VersionString,
        data=action=="dwg" ? Convert.ToBase64String(result) : Encoding.UTF8.GetString(result).TrimStart('\uFEFF')}));
} catch (Exception ex) {
    Console.Write(JsonSerializer.Serialize(new {ok=false,error=ex.Message}));
    Environment.ExitCode = 1;
}

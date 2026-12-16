"""Validate the IFC sample exports with IfcOpenShell, independently of web-ifc."""
from pathlib import Path
import ifcopenshell
import ifcopenshell.validate as validation

root = Path(__file__).parent
for name, count in (("examples/Casa del Lago.ifc", 91), ("output/playwright/mep.ifc", 180)):
    model = ifcopenshell.open(str(root / name))
    logger = validation.json_logger()
    validation.validate(model, logger)
    assert model.schema == "IFC4"
    assert len(model.by_type("IfcBuildingStorey")) == 3
    assert len(model.by_type("IfcElement")) == count
    if count == 180:
        assert len(model.by_type("IfcPipeSegment")) == 12
        assert len(model.by_type("IfcDuctSegment")) == 12
    assert not logger.statements, logger.statements[:3]
    assert not ifcopenshell.get_log().strip()
    print(name, count, "elementos correctos")

import ifcopenshell.geom
from math import isclose
model = ifcopenshell.open(str(root / "output/playwright/rebar.ifc"))
logger = validation.json_logger()
validation.validate(model, logger)
assert not logger.statements, logger.statements[:3]
bars = model.by_type("IfcReinforcingBar")
assert len(bars) == 128 and len(set(b.GlobalId for b in bars)) == 128
assert isclose(sum(b.BarLength for b in bars), 320.32)
settings = ifcopenshell.geom.settings()
for bar in bars:
    shape = ifcopenshell.geom.create_shape(settings, bar)
    assert len(shape.geometry.verts) > 12
    assert isclose(bar.NominalDiameter, .012)
    coords=shape.geometry.verts
    spans=[max(coords[i::3])-min(coords[i::3]) for i in range(3)]
    assert isclose(max(spans),bar.BarLength,abs_tol=1e-5)
print("IFC4 · 128 barras con longitud y diámetro verificados")

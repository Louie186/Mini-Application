# Test files for tools/hta-web/test-spike.js, made with openpyxl (a writer that is not the toolbox's own),
# so the Edge Excel reader is checked against files it did not write.  python3 make-fixtures.py
import datetime, io
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.drawing.image import Image
from PIL import Image as PImage, ImageDraw

N = "5013-KEO-T1-ZZ-DR-A-"
wb = Workbook()
m = wb.active; m.title = "MIDP"
m["A1"] = "Akala - Master Information Delivery Plan"; m.merge_cells("A1:D1"); m["A1"].font = Font(bold=True, size=14)
m.append([]); m.append(["Drawing Number", "Description", "Rev", "Planned"])
for c in "ABCD": m[c + "3"].font = Font(bold=True, color="FFFFFF"); m[c + "3"].fill = PatternFill("solid", fgColor="5B3E7E")
m.append(["Residential"])
rows = [("70100", "Level 1 plan - 1BR type A", "T1"), ("70101", "Level 2 plan - 2BR type B", "T2"), ("70102", "Sections & details <A>", "T1"), ("70103", "Ceiling plan", "T0")]
for i, (n, t, r) in enumerate(rows):
    m.append([N + n + "-" + r, t, r, datetime.date(2026, 12, 15 + i)]); m.cell(m.max_row, 4).number_format = "dd mmm yyyy"
m.append(["Enlarged drawings"]); m.append([N + "70200-T1", "Enlarged toilet", "T1", 45000])
m.column_dimensions["A"].width = 38; m.column_dimensions["B"].width = 44
o = wb.create_sheet("Old MIDP"); o.sheet_state = "hidden"
o.append(["Drawing Number", "Description"]);
for n in ("90100", "90101", "90102", "90103", "90104", "90105", "90106", "90107", "90108", "90109"): o.append([N + n + "-P01", "Superseded " + n])
md = wb.create_sheet("Models")
md.append(["Tower", "Typology", "Model", "Path"])
md.append(["T1", "1BRA", "5013-KEO-T1-ZZ-M3-ARC-1BRA", "Open model"]); md["D2"].hyperlink = "https://acc.autodesk.com/docs/files/projects/akala/T1-1BRA.rvt"
md.append(["T1", "2BRB", "5013-KEO-T1-ZZ-M3-ARC-2BRB", "T1-2BRB.rvt"]); md["D3"].hyperlink = "file:///P:\\Models\\T1-2BRB.rvt"
wb.active = 0
wb.save("midp-sample.xlsx")

# their filled-in coordination tracker (consultant layout), a JPEG of theirs in the second Image column
r = Workbook(); ws = r.active; ws.title = "Coordination"
ws["A1"] = "Akala"; ws.merge_cells("A1:A2"); ws["B1"] = "AKALA ID"; ws.merge_cells("B1:E1")
ws.append([]); ws["A3"], ws["B3"], ws["C3"], ws["D3"], ws["E3"], ws["F3"] = "Level 1", "Comment", "Image", "MEP Response", "Image", "Ref"
ws.append(["Corridor", "Duct clashes with beam at grid C", None, "Duct lowered by 150 - see markup", None, "#1"])
ws.append(["Lobby", "Ceiling void too small", None, "Agreed, ceiling dropped", None, "#2"])
ws.append(["Store", "A comment they changed", None, "Reply to a changed comment", None, "#9"])
for c, w in zip("ABCDEF", (25, 31, 51, 36, 40.5, 7)): ws.column_dimensions[c].width = w
ws.row_dimensions[4].height = 165
pic = PImage.new("RGB", (240, 160), (40, 120, 200)); d = ImageDraw.Draw(pic); d.rectangle((30, 30, 210, 130), fill=(250, 200, 40))
b = io.BytesIO(); pic.save(b, "JPEG"); b.seek(0); img = Image(b); img.anchor = "E4"; ws.add_image(img)
r.save("coord-reply.xlsx")

# an old Excel 97-2003 file (only its first bytes matter: Edge says plainly it can't read it)
open("old-format.xls", "wb").write(bytes.fromhex("D0CF11E0A1B11AE1") + bytes(504))
print("made midp-sample.xlsx, coord-reply.xlsx, old-format.xls")

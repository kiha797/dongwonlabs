# 왕복 시험용 가짜 엑셀 파일
import sys
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Border,Side,Alignment
from openpyxl.worksheet.table import Table,TableStyleInfo
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import CellIsRule,ColorScaleRule
from openpyxl.chart import BarChart,Reference
from openpyxl.comments import Comment
from openpyxl.workbook.defined_name import DefinedName
from openpyxl.worksheet.formula import ArrayFormula
import datetime
w=Workbook();s=w.active;s.title="매출"
s.append(["품목","수량","단가","금액","날짜","비고"])
for i in range(1,21):s.append([f"약품{i}",i*3,1000+i*10,f"=B{i+1}*C{i+1}",datetime.date(2026,1,i),"가 & <나>" if i%2 else None])
s["A23"]="합계";s["D23"]="=SUM(D2:D21)";s["D24"]='=IF(D23>0,"양수","음수")';s["D25"]="=D23/0";s["D26"]="=VLOOKUP(\"약품3\",A2:D21,4,FALSE)";s["D27"]="=SUM(수량들)";s["D28"]="=_xlfn.XLOOKUP(\"약품5\",A2:A21,B2:B21)"
s["D29"]=ArrayFormula("D29","=SUM(B2:B21*C2:C21)")
for c in s[1]:c.font=Font(name="맑은 고딕",bold=True,color="FFFFFF");c.fill=PatternFill("solid",fgColor="1F6F43");c.alignment=Alignment(horizontal="center",vertical="center",wrap_text=True);c.border=Border(*[Side("thin",color="999999")]*4)
for r in range(2,24):s.cell(r,4).number_format='#,##0;[Red]-#,##0';s.cell(r,5).number_format='yyyy"년" m"월" d"일"'
s.column_dimensions["A"].width=22;s.row_dimensions[1].height=30;s.freeze_panes="B2";s.auto_filter.ref="A1:F21";s.sheet_properties.tabColor="FF9900"
s.conditional_formatting.add("B2:B21",CellIsRule(operator="greaterThan",formula=["$C$2/50"],fill=PatternFill("solid",bgColor="FFC7CE")));s.conditional_formatting.add("C2:C21",ColorScaleRule(start_type="min",start_color="FFFFFF",end_type="max",end_color="63BE7B"))
d=DataValidation(type="list",formula1='"가,나,다"');s.add_data_validation(d);d.add("F2:F21")
s["A2"].comment=Comment("메모 시험","시험");s["A24"].hyperlink="https://example.com/?a=1&b=2";s["A24"]="링크"
s.merge_cells("H2:J4");s["H2"]="병합";s.print_title_rows="1:1";s.print_area="A1:F30"
c=BarChart();c.add_data(Reference(s,min_col=2,min_row=1,max_row=21),titles_from_data=True);c.set_categories(Reference(s,min_col=1,min_row=2,max_row=21));s.add_chart(c,"H8")
t=w.create_sheet("표 시트");t.append(["코드","이름","값"])
for i in range(5):t.append([i+1,f"이름{i}",i*1.5])
x=Table(displayName="표1",ref="A1:C6");x.tableStyleInfo=TableStyleInfo(name="TableStyleMedium2",showRowStripes=True);t.add_table(x);t["E1"]="=SUM(매출!D2:D21)";t["E2"]="='매출'!A2&\"!\""; t["E3"]="=SUM(표1[값])"
u=w.create_sheet("지울시트");u["A1"]=1;t["E4"]="=지울시트!A1"
w.defined_names["수량들"]=DefinedName("수량들",attr_text="'매출'!$B$2:$B$21")
w.save(sys.argv[1])

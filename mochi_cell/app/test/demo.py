import sys,datetime
from openpyxl import Workbook
from openpyxl.styles import *
from openpyxl.formatting.rule import DataBarRule,CellIsRule
from openpyxl.worksheet.datavalidation import DataValidation
w=Workbook();s=w.active;s.title="7월 출고";F="맑은 고딕"
s["A1"]="7월 품목별 출고 현황 (예시 자료)";s.merge_cells("A1:G1");s["A1"].font=Font(name=F,size=16,bold=True);s["A1"].alignment=Alignment(horizontal="center",vertical="center");s.row_dimensions[1].height=34
s.append(["번호","품목","구분","수량","단가","금액","상태"]);n=["예시 품목 "+c for c in "가나다라마바사아자차카타파하"];st=["완료","진행","대기"]
for i,x in enumerate(n):s.append([i+1,x,["일반","냉장","긴급"][i%3],(i*37)%90+10,1200+(i*430)%5200,f"=D{i+3}*E{i+3}",st[(i*2)%3]])
r=len(n)+3;s.cell(r,2,"합계");s.cell(r,4,f"=SUM(D3:D{r-1})");s.cell(r,6,f"=SUM(F3:F{r-1})")
b=Border(*[Side("thin",color="C9D3CE")]*4)
for q in s.iter_rows(min_row=2,max_row=r,max_col=7):
  for c in q:
    c.border=b;c.font=Font(name=F,size=11,bold=c.row in(2,r),color="FFFFFF" if c.row==2 else "000000");c.alignment=Alignment(horizontal="center" if c.row==2 or c.column in(1,3,7) else None,vertical="center")
    if c.row==2:c.fill=PatternFill("solid",fgColor="12805C")
    if c.row==r:c.fill=PatternFill("solid",fgColor="E8F3EE")
    if c.column in(4,5,6) and c.row>2:c.number_format="#,##0"
for c,v in zip("ABCDEFG",[7,24,10,14,12,16,12]):s.column_dimensions[c].width=v
s["I2"]="구분";s["J2"]="수량";s["K2"]="금액"
for i,x in enumerate(["일반","냉장","긴급"]):s.cell(i+3,9,x);s.cell(i+3,10,f'=SUMIFS(D3:D{r-1},C3:C{r-1},I{i+3})');s.cell(i+3,11,f'=SUMIFS(F3:F{r-1},C3:C{r-1},I{i+3})').number_format="#,##0"
s.column_dimensions["K"].width=15
s.conditional_formatting.add(f"D3:D{r-1}",DataBarRule("num",0,"max",color="8FD0B5"))
for t,c in (("완료","C6EFCE"),("대기","FFE3B8")):s.conditional_formatting.add(f"G3:G{r-1}",CellIsRule(operator="equal",formula=[f'"{t}"'],fill=PatternFill("solid",bgColor=c)))
d=DataValidation(type="list",formula1='"완료,진행,대기"');s.add_data_validation(d);d.add(f"G3:G{r-1}");s.freeze_panes="A3";w.create_sheet("8월 출고");w.save(sys.argv[1])

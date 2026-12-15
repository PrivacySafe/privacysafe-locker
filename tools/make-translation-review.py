#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Make a translation review workbook for native speakers.

One sheet per language: every documentation page (split into parts), every interface string and
every WordPress plugin string, with the English and the translation side by side, a Status column
(Not reviewed, OK, Needs change), a Suggested translation and a Note. High priority rows: the
security pages, revocation and billing messages, and the setup email. Reviewed workbooks are applied
back with tools/apply-translation-review.py.

  python3 tools/make-translation-review.py --plugin ../privacysafe-locker-wordpress --out review.xlsx

Needs openpyxl (a tool dependency only; Locker itself doesn't use it).
"""
import argparse, json, os, re, subprocess, sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
ap.add_argument('--repo', default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))), help='privacysafe-locker folder')
ap.add_argument('--plugin', required=True, help='privacysafe-locker-wordpress folder')
ap.add_argument('--out', required=True, help='workbook to write (.xlsx)')
ap.add_argument('--date', default='', help='date shown in the title, for example 28 November 2026')
args = ap.parse_args()
C = args.repo; W = args.plugin; OUT = args.out
NAMES={'es':'Spanish','fr':'French','de':'German','pt':'Portuguese (Brazil)','zh-CN':'Chinese (Simplified)','zh-HK':'Chinese (Hong Kong)','ja':'Japanese','ar':'Arabic','he':'Hebrew','ru':'Russian','hi':'Hindi','bn':'Bengali','tr':'Turkish','ko':'Korean','vi':'Vietnamese','sw':'Swahili'}
POMAP={'es':'es_ES','fr':'fr_FR','de':'de_DE','pt':'pt_BR','zh-CN':'zh_CN','zh-HK':'zh_HK','ja':'ja','ar':'ar','he':'he_IL','ru':'ru_RU','hi':'hi_IN','bn':'bn_BD','tr':'tr_TR','ko':'ko_KR','vi':'vi','sw':'sw'}
src=open(C+'/tools/build-docs-site.py',encoding='utf-8').read()
CRIT=set(re.findall(r"'([a-z-]+)'",re.search(r"SECURITY_CRITICAL = \{(.*?)\}",src,re.S).group(1)))
UI=json.loads(subprocess.run(['node','-e',"const S=require('./client/js/i18n-strings.js');process.stdout.write(JSON.stringify(S.strings))"],cwd=C,capture_output=True,text=True).stdout)
H="<!--\nSPDX-FileCopyrightText: 2026 Ivy Cyber LLC\nSPDX-License-Identifier: CC-BY-SA-4.0\n-->\n"
def segments(text):
    if text.startswith(H): text=text[len(H):]
    head,_,body=text.partition('\n\n'); segs=[('front: '+l.split(':',1)[0], l.split(':',1)[1].strip()) for l in head.split('\n') if ':' in l]
    blocks=[]; cur=[]; fence=False
    for line in body.split('\n'):
        if line.strip().startswith('```'): fence=not fence
        if not fence and line.strip()=='' :
            if cur: blocks.append('\n'.join(cur)); cur=[]
        else: cur.append(line)
    if cur: blocks.append('\n'.join(cur))
    out=[]
    for b in blocks:
        if b.lstrip().startswith('|') and not b.lstrip().startswith('```'):
            for i,row in enumerate(b.split('\n')):
                if re.match(r'^\|\s*-', row.strip()): continue
                out.append(('table row',row))
        else: out.append(('heading' if b.startswith('#') else 'text', b))
    return segs, out
def po(path):
    pairs=[]; cur={}; key=None
    for line in open(path,encoding='utf-8'):
        line=line.rstrip('\n')
        m=re.match(r'^(msgid|msgstr) "(.*)"$',line)
        if m:
            key=m.group(1); cur[key]=m.group(2)
            if key=='msgstr': pass
            continue
        m=re.match(r'^"(.*)"$',line)
        if m and key: cur[key]+=m.group(1); continue
        if line.strip()=='' and cur:
            if cur.get('msgid'): pairs.append((cur['msgid'],cur.get('msgstr','')))
            cur={}; key=None
    if cur.get('msgid'): pairs.append((cur['msgid'],cur.get('msgstr','')))
    un=lambda s: s.encode('utf-8').decode('unicode_escape').encode('latin-1').decode('utf-8') if '\\' in s else s
    return [(un(a),un(b)) for a,b in pairs]
pages=sorted(f[:-3] for f in os.listdir(C+'/docs-site/pages/en') if f.endswith('.md'))
F=Font(name='Arial',size=10); FB=Font(name='Arial',size=10,bold=True); FH=Font(name='Arial',size=10,bold=True,color='FFFFFF')
HEAD=PatternFill('solid',fgColor='3B3A36'); EDIT=PatternFill('solid',fgColor='FFF7C2'); WRAP=Alignment(wrap_text=True,vertical='top')
thin=Side(style='thin',color='D0CCC2'); BOX=Border(left=thin,right=thin,top=thin,bottom=thin)
COLS=['ID','Area','Where','Priority','English','Translation','Status','Suggested translation','Note']
WID=[9,12,26,9,52,52,15,40,30]
wb=Workbook(); rd=wb.active; rd.title='Read me'
stats=[]
for lang in NAMES:
    sh=wb.create_sheet(f'{NAMES[lang]} ({lang})'[:31])
    sh.append(COLS)
    for i,c in enumerate(sh[1]): c.font=FH; c.fill=HEAD; c.alignment=WRAP; c.border=BOX
    for i,w in enumerate(WID): sh.column_dimensions['ABCDEFGHI'[i]].width=w
    rows=[]
    dl=lang
    for p in pages:
        en=open(f'{C}/docs-site/pages/en/{p}.md',encoding='utf-8').read(); tf=f'{C}/docs-site/pages/{dl}/{p}.md'
        assert os.path.exists(tf), 'missing translation: ' + tf
        tr=open(tf,encoding='utf-8').read()
        fe,be=segments(en); ft,bt=segments(tr)
        pr='High' if p in CRIT else 'Normal'
        fd=dict(ft)
        for k,v in fe: rows.append(('Docs',f'{p}.md, {k[7:]}',pr,v,fd.get(k,'')))
        if len(be)==len(bt):
            for n,((ke,ve),(kt,vt)) in enumerate(zip(be,bt),1): rows.append(('Docs',f'{p}.md, part {n} ({ke})',pr,ve,vt))
        else:
            rows.append(('Docs',f'{p}.md, whole page (parts differ)',pr,'\n\n'.join(v for _,v in be),'\n\n'.join(v for _,v in bt)))
    for k in UI['en']:
        pr='High' if re.match(r'^(rv|rc|ag|acc)',k) else 'Normal'
        rows.append(('Interface',k,pr,UI['en'][k],UI[lang].get(k,'')))
    for a,b in po(f'{W}/languages/privacysafe-locker-{POMAP[lang]}.po'):
        rows.append(('WordPress','plugin text','High' if 'Welcome to PrivacySafe Locker' in a or 'access and billing' in a else 'Normal',a,b))
    for n,(area,where,pr,e,t) in enumerate(rows,1):
        sh.append([f'{lang}-{n:04d}',area,where,pr,e,t,'Not reviewed','',''])
    last=sh.max_row
    for row in sh.iter_rows(min_row=2,max_row=last):
        for c in row: c.font=F; c.alignment=WRAP; c.border=BOX
        row[3].font=FB if row[3].value=='High' else F
        for c in row[6:9]: c.fill=EDIT
    dv=DataValidation(type='list',formula1='"Not reviewed,OK,Needs change"',allow_blank=False); sh.add_data_validation(dv); dv.add(f'G2:G{last}')
    sh.freeze_panes='E2'; sh.auto_filter.ref=f'A1:I{last}'
    if lang in ('ar','he'):
        for row in sh.iter_rows(min_row=2,max_row=last,min_col=6,max_col=6):
            for c in row: c.alignment=Alignment(wrap_text=True,vertical='top',horizontal='right',readingOrder=2)
    stats.append((lang,sh.title,last-1))
# Read me
rd.column_dimensions['A'].width=30; rd.column_dimensions['B'].width=14; rd.column_dimensions['C'].width=14; rd.column_dimensions['D'].width=14; rd.column_dimensions['E'].width=14; rd.column_dimensions['F'].width=16; rd.column_dimensions['G'].width=60
lines=[('PrivacySafe Locker: translation review' + (' (' + args.date + ')' if args.date else ''),FB),
('Please check each row in your language and mark it.',F),
('',F),('How to review',FB),
('1. Open the sheet for your language. Rows marked High priority (security pages, revocation and billing messages, the setup email) come first: filter the Priority column.',F),
('2. Edit only the yellow columns: Status (OK or Needs change), Suggested translation, and Note.',F),
('3. Keep these exactly as they are: {{ui:...}} placeholders, links, text in backticks, product names (PrivacySafe, Locker, Nearby), and plan names (Starter, Plus, Max, Pro).',F),
('4. Access Words and Access Emojis are never translated: the word and emoji lists stay as they are.',F),
('5. Do not use long dashes (em or en dashes) in any suggestion; use commas, colons or periods.',F),
('6. Docs rows are split into parts so you can compare them line by line. "Whole page" rows appear only where the parts could not be matched.',F),
('',F),('Example of a filled-in row',FB)]
r=1
for text,font in lines: rd.cell(row=r,column=1,value=text).font=font; r+=1
ex=['es-0000','Interface','agInviteBad','High','That invitation can’t be used. It may have expired or been used already.','Esa invitación no se puede usar. Puede que haya caducado o que ya se haya usado.','Needs change','Esta invitación no se puede usar: puede que haya caducado o ya se haya usado.','More natural with a colon.']
for i,h in enumerate(COLS): c=rd.cell(row=r,column=i+1,value=h); c.font=FH; c.fill=HEAD
r+=1
for i,v in enumerate(ex): c=rd.cell(row=r,column=i+1,value=v); c.font=F; c.alignment=WRAP; c.fill=EDIT if i>=6 else PatternFill()
r+=2
rd.cell(row=r,column=1,value='Progress by language (updates as reviewers mark rows)').font=FB; r+=1
hdr=['Language','Rows','OK','Needs change','Not reviewed','Reviewed (%)']
for i,h in enumerate(hdr): c=rd.cell(row=r,column=i+1,value=h); c.font=FH; c.fill=HEAD
first=r+1
for lang,title,n in stats:
    r+=1; q="'"+title.replace("'","''")+"'"
    rd.cell(row=r,column=1,value=title).font=F
    rd.cell(row=r,column=2,value=f'=COUNTA({q}!A:A)-1').font=F
    rd.cell(row=r,column=3,value=f'=COUNTIF({q}!G:G,"OK")').font=F
    rd.cell(row=r,column=4,value=f'=COUNTIF({q}!G:G,"Needs change")').font=F
    rd.cell(row=r,column=5,value=f'=COUNTIF({q}!G:G,"Not reviewed")').font=F
    c=rd.cell(row=r,column=6,value=f'=IF(B{r}=0,0,(C{r}+D{r})/B{r})'); c.font=F; c.number_format='0.0%'
r+=1; rd.cell(row=r,column=1,value='All languages').font=FB
for col in 'BCDE': rd[f'{col}{r}']=f'=SUM({col}{first}:{col}{r-1})'; rd[f'{col}{r}'].font=FB
rd[f'F{r}']=f'=IF(B{r}=0,0,(C{r}+D{r})/B{r})'; rd[f'F{r}'].font=FB; rd[f'F{r}'].number_format='0.0%'
r+=2; rd.cell(row=r,column=1,value='Sources: documentation pages (docs-site/pages), interface text (client/js/i18n-strings.js) and the WordPress plugin (languages/*.po), as of this release. Text is CC BY-SA 4.0.').font=F
wb.save(OUT); print(OUT); print('rows per language:', {l:n for l,_,n in stats})
print('Recalculate the progress formulas by opening the workbook once in a spreadsheet application, or with LibreOffice.')

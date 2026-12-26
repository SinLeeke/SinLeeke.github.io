"""Las 628 peleas de 2025-2026 que el modelo no conocia, con lo que dijo y lo que paso.
   Entrada: copia de ufc.db y de winner_xgb_split.pkl (proyecto ufc_predictor). Misma cuenta que modelado/evaluar_modelo.py."""
import sys,sqlite3,pickle,json,warnings,unicodedata,numpy as np,pandas as pd
warnings.filterwarnings('ignore')
b,sal=sys.argv[1:3]
c=sqlite3.connect(b+'/data_ufc.db')
d=pd.read_sql('select * from csv_data__processed__features_csv order by _row_order',c); d['date']=pd.to_datetime(d.date)
m=pickle.load(open(b+'/models_winner_xgb_split.pkl','rb')); cols=list(m.get_booster().feature_names)
for k in cols+['y']: d[k]=pd.to_numeric(d[k])
t=d[d.date>='2025-01-01'].reset_index(drop=True); p=m.predict_proba(t[cols])[:,1]
A=t.iloc[::2].reset_index(drop=True); s=(p[::2]+1-p[1::2])/2
n=lambda x:''.join(ch for ch in unicodedata.normalize('NFKD',x).lower() if ch.isalnum())
f=pd.read_sql('select * from csv_data__processed__ufcstats_fights_csv where date>="2024-12-25"',c)
idx={}
for r in f.itertuples(): idx.setdefault(frozenset((n(r.fighter_a),n(r.fighter_b))),[]).append(r)
ev={};ND={};filas=[];sin=0;malo=0
def nd(x): return ND.setdefault(x,len(ND))
for i,r in A.iterrows():
    q=[z for z in idx.get(frozenset((n(r.fighter_a),n(r.fighter_b))),[]) if abs((pd.Timestamp(z.date)-r.date).days)<=2]
    gana=r.fighter_a if r.y==1 else r.fighter_b
    if q:
        z=q[0]; rd,tm,evn=int(z.round or 0),z.time or '',z.event
        if n(z.winner or '')!=n(gana): malo+=1; print('ojo',z.date,z.fighter_a,z.fighter_b,'| ficha:',z.winner,z.method,'| dataset:',gana,r.method)
    else: sin+=1; print('sin ficha',r.date.date(),r.fighter_a,r.fighter_b); rd,tm,evn=0,'',(f.event[f.date==r.date.strftime('%Y-%m-%d')].iloc[:1].tolist() or [''])[0]
    e=ev.setdefault((r.date.strftime('%Y-%m-%d'),evn),len(ev))
    pa=float(s[i]); fav=pa>=.5
    # [evento, el que eligio el modelo, el otro, seguridad en decimas de %, acerto, metodo, asalto, minuto]
    filas.append([e,nd(r.fighter_a if fav else r.fighter_b),nd(r.fighter_b if fav else r.fighter_a),round((pa if fav else 1-pa)*1000),int(fav==(r.y==1)),{'KO/TKO':0,'Submission':1,'Decision':2}[r.method],rd,tm])
print(len(filas),'aciertos',sum(x[4] for x in filas),'sin ficha',sin,'ganador distinto',malo,'eventos',len(ev),'peleadores',len(ND))
print([k for k in ev if not k[1]][:10])
pickle.dump((filas,list(ev),list(ND)),open(b+'/filas.pkl','wb'))
js='/* Las 628 peleas de UFC de 2025 y 2026 que el modelo no conocía. Lo genera generar-ufc.py con la base del predictor; misma cuenta que modelado/evaluar_modelo.py.\n   P: [evento, a quién eligió, contra quién, seguridad en décimas de %, si acertó, cómo terminó (0 KO/TKO, 1 sumisión, 2 decisión), asalto, minuto] */\n'
js+='export const EVENTOS = '+json.dumps([list(k) for k in ev],ensure_ascii=False,separators=(',',':'))+';\nexport const NOMBRES = '+json.dumps('|'.join(ND),ensure_ascii=False)+".split('|');\nexport const P = "+json.dumps(filas,ensure_ascii=False,separators=(',',':'))+';\n'
open(sal,'w',encoding='utf8',newline='\n').write(js)
import gzip;print(len(js),len(gzip.compress(js.encode())))
for x in filas[-3:]: print(list(ev)[x[0]],list(ND)[x[1]],'sobre',list(ND)[x[2]],x[3:])

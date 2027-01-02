# Draws The Mempool. Run it with: python3 examples/mempool/make.py
import json, math, random, os
random.seed(21)
P=[];R=lambda v:round(v,3)
def part(shape,at,size,color,**k):
    P.append({**({'id':k.pop('id')} if 'id' in k else {}),'shape':shape,'at':[R(a) for a in at],'size':[R(s) for s in size],'color':color,**k})
rad=math.radians; dark='#2b2f63'; steel='#4a5096'; pale='#b9bfe8'; orange='#ff8a1c'; amber='#ffb454'; blue='#7fd4ff'
# plinth, in two shallow steps, edged with light
part('cylinder',[0,.14,0],[24.6,.28,24.6],'#4b4f78',surface='stone'); part('cylinder',[0,.4,0],[20.5,.26,20.5],'#343867',surface='tile',rough=.35)
part('torus',[0,.3,0],[24.2,24.2,.5],orange,glow=2.2,turn=[90,0,0],solid=False); part('torus',[0,.53,0],[7.6,7.6,.8],amber,glow=2.4,turn=[90,0,0],solid=False)
# ten fins that twist as they climb: wide at the foot, drawn in at the waist, open again at the crown
K,H,N=17,27.6,10
radius=lambda t:4.75+4.6*(1-t)**2.1+3.2*t**3.2
def spine(f,t): a=rad(360/N*f+18+118*t); r=radius(t); return [r*math.cos(a),.4+t*H,r*math.sin(a)]
unit=lambda v:[q/math.sqrt(sum(w*w for w in v)) for q in v]
dot=lambda u,v:sum(p*q for p,q in zip(u,v))
def lean(up,out):
    # turn angles that stand a box along `up` with its width facing `out`
    x=unit([o-dot(out,up)*u for o,u in zip(out,up)]); z=[x[1]*up[2]-x[2]*up[1],x[2]*up[0]-x[0]*up[2],x[0]*up[1]-x[1]*up[0]]
    return [R(math.degrees(v)) for v in (math.atan2(-z[1],z[2]),math.asin(max(-1,min(1,z[0]))),math.atan2(-up[0],x[0]))]
for f in range(N):
    for k in range(K):
        p,q=spine(f,k/K),spine(f,(k+1)/K); m=[(u+v)/2 for u,v in zip(p,q)]; t=(k+.5)/K; up=unit([v-u for u,v in zip(p,q)]); L=math.dist(p,q)
        out=unit([m[0],0,m[2]]); turn=lean(up,out); d=1.9-.85*math.sin(math.pi*min(1,t*1.05))
        part('box',m,[d,L*1.045,.3],dark if k%2 else '#333a78',surface='panel',metal=.55,rough=.38,turn=turn,**({} if k<2 else {'solid':False}))
        for side,c,g,show in ((1,orange,1.5,f%2==0),(-1,blue,1.2,f%2==1)):
            if show: part('box',[m[i]+out[i]*side*(d/2+.03) for i in range(3)],[.08,L*1.03,.14],c,glow=g,turn=turn,solid=False)
# the glass shaft in the middle
part('cylinder',[0,14.6,0],[4.4,27.6,4.4],'#a9c4ff',opacity=.16,rough=.05,solid=False)
for y in (6.6,12.4,18.2,24): part('torus',[0,y,0],[4.9,4.9,.7],pale,glow=.7,turn=[90,0,0],solid=False)
# transactions drifting up around it
n=54
for i in range(n):
    t=(i+.5)/n; a=rad(i*137.5); y=2.9+t*25; s=random.choice([.38,.45,.55,.7,.95]) ; r=min(radius(y/28)-1.5,3.0+random.random()*.9)
    m={'type':'bob','speed':R(random.uniform(.25,.7)),'amount':R(random.uniform(.5,1))} if i%2 else {'type':'spin','speed':R(random.uniform(-.9,.9) or .4)}
    part('box',[r*math.cos(a),y,r*math.sin(a)],[s]*3,random.choice(['#ff7a12','#ff7a12','#ff9a30','#ff5f10']),glow=R(random.uniform(.55,1.15)),turn=[random.randint(0,40),random.randint(0,80),0],motion=m,solid=False)
# the next block, filling up at the crown
B=4; c=1.5; base=29.1
for x in range(B):
    for y in range(B):
        for z in range(B):
            if y==3 and random.random()<.62 or y==2 and random.random()<.3: continue
            if 0<x<B-1 and 0<z<B-1 and y<2: continue
            part('box',[(x-1.5)*c,base+c/2+y*c,(z-1.5)*c],[c*.88]*3,random.choice(['#ff7a12','#ff6a10','#ff8c1e','#ff9a30']),glow=R(random.uniform(.5,1.1)),solid=False)
e=B*c+.3; top=base+e
for sx in (-1,1):
    for sz in (-1,1): part('box',[sx*e/2,base+e/2-.15,sz*e/2],[.14,e,.14],pale,metal=.9,rough=.2,solid=False)
    for y in (base-.15,top-.15): part('box',[sx*e/2,y,0],[.14,.14,e],pale,metal=.9,rough=.2,solid=False); part('box',[0,y,sx*e/2],[e,.14,.14],pale,metal=.9,rough=.2,solid=False)
part('cylinder',[0,28.72,0],[8.6,.35,8.6],dark,surface='panel',metal=.5,rough=.4,solid=False); part('torus',[0,28.75,0],[8.8,8.8,1.4],orange,glow=2.4,turn=[90,0,0],solid=False)
# the lounge below: a curved bar with stools, left open to the street
for i in range(9):
    a=rad(200+i*17.5); part('box',[5.15*math.cos(a),1.05,5.15*math.sin(a)],[.62,1.05,1.66],'#6b4a33',surface='wood',turn=[0,-math.degrees(a),0]); part('box',[5.1*math.cos(a),1.61,5.1*math.sin(a)],[.86,.08,1.72],'#d8dcf5',surface='stone',rough=.25,turn=[0,-math.degrees(a),0],solid=False)
    part('box',[5.48*math.cos(a),.66,5.48*math.sin(a)],[.04,.06,1.6],amber,glow=2,turn=[0,-math.degrees(a),0],solid=False)
    if i%2==0: part('cylinder',[6.5*math.cos(a),1.18,6.5*math.sin(a)],[.5,.1,.5],orange,surface='fabric'); part('cylinder',[6.5*math.cos(a),.84,6.5*math.sin(a)],[.09,.62,.09],pale,metal=.9,rough=.2)
# street side: a light path in, and two planters
for i in range(5): part('box',[0,.56,5+i*1.15],[2.6,.04,.16],amber,glow=1.8,solid=False)
for s in (-1,1):
    part('cylinder',[s*7.9,.72,7.1],[2.3,.5,2.3],steel,surface='concrete'); part('cylinder',[s*7.9,1.7,7.1],[.2,1.8,.2],'#6a4b36',surface='bark')
    for dx,dy,dz,q in ((0,3,0,1.9),(.55,2.5,.3,1.3),(-.5,2.6,-.35,1.4)): part('sphere',[s*7.9+dx,dy,7.1+dz],[q]*3,'#4f8f5c',surface='fabric',solid=False)
part('box',[0,5.05,9.75],[6.4,1.1,.28],dark,surface='panel',metal=.5,rough=.4,solid=False)
for s in (-1,1): part('box',[s*3.35,2.8,9.75],[.3,5.6,.34],dark,surface='panel',metal=.5,rough=.4); part('box',[s*3.15,2.8,9.9],[.06,5.1,.06],orange,glow=2.6,solid=False)
# ---- the square around the tower, out to the edge of a 58 m plot ----
def line(cx,cz,r,color,g,n,y=.11,w=.16):
    # a thin ring of light, made of short straight pieces
    for k in range(n):
        a=2*math.pi*(k+.5)/n; part('box',[cx+r*math.cos(a),y,cz+r*math.sin(a)],[w,.05,2*r*math.sin(math.pi/n)*1.02],color,glow=g,turn=[0,-math.degrees(a),0],solid=False)
ring='#54587f'; slab='#3a3e6b'; green='#4f8f5c'
part('cylinder',[0,.04,0],[56,.08,56],ring,surface='stone',rough=.6); line(0,0,27.6,orange,1.5,64); line(0,0,11.9,blue,1.2,36,w=.1)
# the chain: mined blocks lead from the street to the tower, each a little fuller than the last
for i in range(5):
    for s in (-1,1):
        x,z=s*(4.9+i*.55),14.2+i*2.9; w=1.9; fill=(5-i)/5
        part('box',[x,.5,z],[w,.84,w],slab,surface='panel',metal=.45,rough=.4); part('box',[x,.95+fill*.75,z],[w*.8,fill*1.5,w*.8],['#ff7a12','#ff8c1e','#ff9a30','#ff6a10','#ff7a12'][i],glow=R(.55+.1*i),solid=False)
        for a in (-1,1):
            for b in (-1,1): part('box',[x+a*w*.46,1.75,z+b*w*.46],[.07,1.7,.07],pale,metal=.9,rough=.2,solid=False)
        part('box',[x,2.62,z],[w,.08,w],pale,metal=.9,rough=.2,solid=False)
        if i<4: part('box',[x+s*.28,.34,z+1.45],[.34,.22,1.1],amber,glow=.9,solid=False)
for i in range(12): part('box',[0,.1,13.4+i*1.28],[3.4,.03,.14],amber,glow=1.5,solid=False)
# still water on both sides, with stepping stones and light under the edge
for s in (-1,1):
    part('cylinder',[s*18.4,.2,2],[12.4,.34,12.4],slab,surface='stone'); part('cylinder',[s*18.4,.385,2],[11.5,.04,11.5],'#1c3f6e',metal=.85,rough=.06,solid=False); line(s*18.4,2,6.02,blue,1.4,28,y=.4,w=.12)
    for k in range(7):
        a=rad(k*51+20); q=.9+.5*(k%3); part('box',[s*18.4+3.4*math.cos(a),.5+q/2+.35*(k%2),2+3.4*math.sin(a)],[q]*3,random.choice(['#ff7a12','#ff9a30','#ff5f10']),glow=R(random.uniform(.5,1)),turn=[0,k*23,0],motion={'type':'bob','speed':R(.25+.06*k),'amount':.5},solid=False)
# six tall fins stand round the back like a broken ring, so the square feels held
for k in range(7):
    a=rad(200+k*23.4); r=25.4; h=7.5+5.5*math.sin(math.pi*k/6)
    part('box',[r*math.cos(a),h/2,-r*math.sin(-a)],[1.5,h,.55],dark,surface='panel',metal=.5,rough=.4,turn=[0,-math.degrees(a)+90,0]); part('box',[(r-.3)*math.cos(a),h/2,(r-.3)*math.sin(a)],[.1,h-.4,.1],orange if k%2 else blue,glow=1.6,solid=False)
# planting and seats
for k,(a,r) in enumerate([(52,23),(128,23),(25,25.2),(155,25.2),(-12,25),(192,25),(-38,23.6),(218,23.6)]):
    x,z=r*math.cos(rad(a)),r*math.sin(rad(a)); part('cylinder',[x,.42,z],[3,.72,3],steel,surface='concrete'); part('cylinder',[x,2,z],[.26,2.6,.26],'#6a4b36',surface='bark')
    for dx,dy,dz,q in ((0,4.1,0,2.9),(.9,3.4,.4,2),(-.8,3.5,-.5,2.1),(.1,5.1,.1,1.9)): part('sphere',[x+dx,dy,z+dz],[q]*3,green if k%2 else '#5c9a4f',surface='fabric',solid=False)
for s in (-1,1):
    for z in (-8,11.5): part('box',[s*12.6,.46,z],[3.4,.14,.8],'#8a5f3e',surface='wood'); part('box',[s*12.6,.22,z],[2.8,.36,.5],slab,surface='concrete')
d={'version':1,'parcel':'open','name':'The Mempool','about':'Transactions drift up through the tower and settle into the next block at the top. Mined blocks line the way in. Take a seat at the bar and watch them go.','builder':'OrangeCity','credits':'An example build by Orange City','ground':'#3d4068','squatter':{'at':[-10.116,1.45,-23.603],'turn':-156.8},'parts':P,
 'lights':[{'at':[0,3,0],'color':'#ffa24a','power':120,'reach':15},{'at':[0,12,0],'color':'#ff8a2a','power':90,'reach':17},{'at':[0,21,0],'color':'#ff8a2a','power':90,'reach':17},{'at':[0,32,5.5],'color':'#ffb066','power':60,'reach':20},{'at':[0,4,9],'color':'#ffb066','power':60,'reach':11},{'at':[0,2.2,-7],'color':'#7fc8ff','power':60,'reach':12},{'at':[18.4,3,2],'color':'#ff9a40','power':90,'reach':14},{'at':[-18.4,3,2],'color':'#ff9a40','power':90,'reach':14},{'at':[0,3,20],'color':'#ffb066','power':80,'reach':13}],
 'signs':[{'text':'THE MEMPOOL','at':[0,5.05,9.92],'turn':0,'height':.62,'color':'#ffe2bd'}],
 'interactions':[{'at':[0,1.4,-4],'reach':3.4,'prompt':'Ask the bar','action':'say','text':'Small ones, big ones, all waiting for the same ride. Next block should be along in about ten minutes.'}]}
for o in (os.path.join(os.path.dirname(os.path.abspath(__file__)),'parcel.json'),):
    os.makedirs(os.path.dirname(o),exist_ok=True); s=json.dumps(d,separators=(',',':')).replace('"parts":[','"parts":[\n').replace('},{"shape"','},\n{"shape"'); open(o,'w').write(s+'\n')
print(len(P),'parts')

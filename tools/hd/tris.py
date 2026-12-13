import json,struct,sys;b=open(sys.argv[1],'rb').read(1<<25);l=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+l]);n=0
for m in j['meshes']:
  for p in m['primitives']: n+=(j['accessors'][p['indices']]['count'] if 'indices' in p else j['accessors'][p['attributes']['POSITION']]['count'])//3
print(n)

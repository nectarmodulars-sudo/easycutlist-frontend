/* LayoutKaro · layout options
   The three generated layouts for the sample 2BHK plan (Standard, Space saver, Max storage).
   Each item is a Cutlist Builder item: x,y = plan corner in inches; W,H,D in mm; face = where its front looks.
   Later this file is replaced by the layout engine output from the API.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
const K = [
  I({id:'k1',room:'Kitchen',name:'Kitchen base · sink run',type:'base',x:33,y:9,face:'N',W:2438,H:860,D:600,sh:5,shelves:1,extra:'sink',fin:'acr'}),
  I({id:'k2',room:'Kitchen',name:'Kitchen base · hob run',type:'base',x:9,y:9,face:'W',W:1829,H:860,D:600,sh:2,shelves:1,dr:3,extra:'hob',fin:'acr'})
];
const PJ = I({id:'p1',room:'Pooja',name:'Mandir unit',type:'mandir',x:240,y:138,face:'E',W:990,H:2134,D:457,sh:2,dr:2,lam:'GRN-880',fin:'pu'});
const OPTIONS = {
  standard:{name:'Standard', tag:'Balanced, the usual 2BHK set-up', items:[
    ...K, I({id:'k3',room:'Kitchen',name:'Kitchen wall unit',type:'wall',x:33,y:9,face:'N',W:2438,H:720,D:330,sh:5,shelves:1,elev:1420,lam:'CNT-509',fin:'acr'}),
    I({id:'h2',room:'Hall',name:'TV unit (wall-hung)',type:'tv',x:113,y:190,face:'E',W:1524,H:450,D:400,sh:2,dr:2,elev:400,lam:'GRN-1220',car:'hdhmr'}),
    I({id:'h4',room:'Hall',name:'Shoe rack',type:'shoe',x:9,y:266,face:'S',W:610,H:915,D:400,sh:2,shelves:4,lam:'GRN-1220',car:'hdhmr'}),
    I({id:'b1',room:'Bed 1',name:'Queen bed (box)',type:'bed',x:183,y:9,face:'E',W:1524,H:450,D:1905,lam:'GRN-1220'}),
    I({id:'b2',room:'Bed 1',name:'Side table',type:'side',x:240,y:69,face:'E',W:457,H:560,D:457,dr:2,lam:'GRN-1220'}),
    I({id:'b3',room:'Bed 1',name:'Sliding wardrobe',type:'wardrobe',x:186,y:105,face:'S',W:1829,H:2134,D:610,sh:2,slide:1,shelves:4,dr:2,lam:'MRK-7712'}),
    I({id:'b4',room:'Bed 1',name:'Dresser with mirror',type:'dresser',x:138,y:24,face:'W',W:1219,H:760,D:457,dr:3,lam:'GRN-1220'}),
    PJ,
    I({id:'c1',room:'Bed 2',name:'Bed 4\' (box)',type:'bed',x:183,y:234,face:'E',W:1219,H:450,D:1905}),
    I({id:'c2',room:'Bed 2',name:'Sliding wardrobe',type:'wardrobe',x:186,y:186,face:'N',W:1829,H:2134,D:610,sh:2,slide:1,shelves:4,dr:2,lam:'ROY-330'}),
    I({id:'c3',room:'Bed 2',name:'Study table',type:'study',x:140,y:258,face:'S',W:914,H:760,D:610,shelves:1,dr:1,car:'hdhmr'})
  ], loose:[{id:'L1',room:'Hall',name:'3-seater sofa',kind:'sofa',x:9,y:150,w:33,d:84},{id:'L2',room:'Hall',name:'Dining table, 4 seats',kind:'dining',x:48,y:114,w:48,d:30},{id:'L3',room:'Kitchen',name:'Fridge',kind:'fridge',x:99,y:51,w:30,d:30}]},
  saver:{name:'Space saver', tag:'Wall beds and folding dining: most open floor', items:[
    ...K, I({id:'k3',room:'Kitchen',name:'Kitchen wall unit',type:'wall',x:33,y:9,face:'N',W:2438,H:720,D:330,sh:5,shelves:1,elev:1420,lam:'CNT-509',fin:'acr'}),
    I({id:'h2',room:'Hall',name:'TV unit (wall-hung)',type:'tv',x:113,y:190,face:'E',W:1524,H:450,D:400,sh:2,dr:2,elev:400,lam:'GRN-1220',car:'hdhmr'}),
    I({id:'h6',room:'Hall',name:'Folding wall dining',type:'foldtable',x:78,y:90,face:'N',W:1219,H:760,D:152,lam:'GRN-880'}),
    I({id:'h4',room:'Hall',name:'Shoe rack with seat',type:'shoe',x:9,y:266,face:'S',W:610,H:457,D:400,sh:2,shelves:1,lam:'GRN-1220',car:'hdhmr'}),
    I({id:'b1',room:'Bed 1',name:'Queen wall bed',type:'murphy',x:240,y:21,face:'E',W:1676,H:2134,D:457,lam:'MRK-7712'}),
    I({id:'b3',room:'Bed 1',name:'Sliding wardrobe + loft',type:'wardrobe',x:186,y:105,face:'S',W:1829,H:2134,D:610,sh:2,slide:1,shelves:4,dr:2,loft:600,lam:'MRK-7712'}),
    I({id:'b4',room:'Bed 1',name:'Floating dresser',type:'wall',x:138,y:24,face:'W',W:1016,H:305,D:305,dr:2,elev:660,lam:'GRN-1220'}),
    PJ,
    I({id:'c1',room:'Bed 2',name:'4\' wall bed with desk',type:'murphy',x:183,y:264,face:'S',W:1905,H:1168,D:457,desk:1,lam:'MRK-4401'}),
    I({id:'c2',room:'Bed 2',name:'Sliding wardrobe + loft',type:'wardrobe',x:186,y:186,face:'N',W:1829,H:2134,D:610,sh:2,slide:1,shelves:4,dr:2,loft:600,lam:'ROY-330'})
  ], loose:[{id:'L1',room:'Hall',name:'Sofa-cum-bed',kind:'sofa',x:9,y:150,w:33,d:84,sleeps:1},{id:'L3',room:'Kitchen',name:'Fridge',kind:'fridge',x:99,y:51,w:30,d:30}]},
  storage:{name:'Max storage', tag:'Lofts, tall units and storage beds', items:[
    ...K, I({id:'k3',room:'Kitchen',name:'Kitchen wall unit + loft',type:'wall',x:33,y:9,face:'N',W:2438,H:1000,D:330,sh:5,shelves:2,elev:1420,lam:'CNT-509',fin:'acr'}),
    I({id:'h2',room:'Hall',name:'TV unit with storage',type:'tv',x:113,y:186,face:'E',W:1930,H:600,D:400,sh:3,dr:2,elev:300,lam:'GRN-1220',car:'hdhmr'}),
    I({id:'h5',room:'Hall',name:'Crockery unit',type:'unit',x:78,y:90,face:'N',W:1219,H:2134,D:406,sh:3,shelves:4,lam:'GRN-1220'}),
    I({id:'h4',room:'Hall',name:'Shoe cabinet (tall)',type:'shoe',x:9,y:266,face:'S',W:610,H:1219,D:400,sh:2,shelves:5,lam:'GRN-1220',car:'hdhmr'}),
    I({id:'b1',room:'Bed 1',name:'Queen hydraulic bed',type:'bed',x:183,y:9,face:'E',W:1524,H:450,D:1905,hyd:1,lam:'GRN-1220'}),
    I({id:'b2',room:'Bed 1',name:'Side table',type:'side',x:240,y:69,face:'E',W:457,H:560,D:457,dr:2,lam:'GRN-1220'}),
    I({id:'b6',room:'Bed 1',name:'Overhead cabinet above bed',type:'wall',x:246,y:9,face:'E',W:1524,H:508,D:305,sh:3,elev:1320,lam:'GRN-1220'}),
    I({id:'b3',room:'Bed 1',name:'Sliding wardrobe + loft (full)',type:'wardrobe',x:183,y:105,face:'S',W:1905,H:2134,D:610,sh:2,slide:1,shelves:4,dr:3,loft:600,lam:'MRK-7712'}),
    I({id:'b7',room:'Bed 1',name:'Loft over door',type:'wall',x:138,y:117,face:'S',W:1143,H:560,D:305,sh:2,elev:2184,lam:'MRK-7712'}),
    I({id:'b4',room:'Bed 1',name:'Dresser with mirror',type:'dresser',x:138,y:24,face:'W',W:1219,H:760,D:457,dr:3,lam:'GRN-1220'}),
    PJ,
    I({id:'c1',room:'Bed 2',name:'4\' hydraulic bed',type:'bed',x:183,y:234,face:'E',W:1219,H:450,D:1905,hyd:1}),
    I({id:'c2',room:'Bed 2',name:'Sliding wardrobe + loft',type:'wardrobe',x:186,y:186,face:'N',W:1829,H:2134,D:610,sh:2,slide:1,shelves:4,dr:2,loft:600,lam:'ROY-330'}),
    I({id:'c4',room:'Bed 2',name:'Tall bookshelf',type:'unit',x:138,y:222,face:'W',W:864,H:2134,D:305,shelves:6}),
    I({id:'c3',room:'Bed 2',name:'Study table',type:'study',x:140,y:258,face:'S',W:914,H:760,D:610,shelves:1,dr:1,car:'hdhmr'})
  ], loose:[{id:'L1',room:'Hall',name:'3-seater sofa',kind:'sofa',x:9,y:150,w:33,d:84},{id:'L2',room:'Hall',name:'Dining table, 4 seats',kind:'dining',x:48,y:140,w:48,d:30},{id:'L3',room:'Kitchen',name:'Fridge',kind:'fridge',x:99,y:51,w:30,d:30}]}
};

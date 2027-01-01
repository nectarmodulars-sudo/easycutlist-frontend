/* LayoutKaro · hardware
   Hardware per item: sliding system, hinges, channels, hydraulic kit, wall-bed mechanism, handles.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
function hardware(it){
  const l = [];
  if (it.type==='wardrobe' && it.slide) l.push(['Sliding system',1,HW.slide]);
  if (it.type==='murphy') l.push(['Wall-bed mechanism',1,HW.murphy]);
  if (it.type==='foldtable') l.push(['Folding brackets',1,HW.fold]);
  const hinged = (it.type==='wardrobe' && !it.slide) ? it.sh : (['base','wall','tv','shoe','unit','mandir'].includes(it.type) ? it.sh : 0), loftSh = it.loft ? Math.max(2,it.sh) : 0;
  if (hinged+loftSh) l.push(['Hinges',(hinged+loftSh)*2,HW.hinge]);
  if (it.dr) l.push(['Drawer channels',it.dr,HW.channel]);
  if (it.type==='bed' && it.hyd) l.push(['Hydraulic kit',1,HW.hyd]);
  const handles = hinged + loftSh + (it.dr||0) + (it.slide?2:0) + (it.type==='murphy'?2:0); if (handles) l.push(['Handles',handles,HW.handle]);
  return l;
}

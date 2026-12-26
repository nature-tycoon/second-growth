// Return a browser expression for the existing studio capture() helper.
// Use one scale per view, fitted to stable landmarks. Never stretch the head.
export function board(columns, width=320, height=300) {
  if(!columns.length||!columns[0].images.length||columns.some(c=>c.images.length!==columns[0].images.length))
    throw Error('Comparison needs matching views');
  for(const {images} of columns)for(const {src,crop} of images){
    if(!src||crop&&(!Array.isArray(crop)||crop.length!==4||!crop.every(Number.isFinite)||crop[2]<=0||crop[3]<=0))
      throw Error('Invalid comparison source or crop');
  }
  return '('+render.toString()+')('+JSON.stringify(columns)+','+width+','+height+')';
}

async function render(columns,width,height){
  const canvas=document.createElement('canvas'),header=32;
  canvas.width=columns.length*width;
  canvas.height=header+columns[0].images.length*height;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#898183';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.font='500 16px system-ui';
  for(const [i,{label,images}] of columns.entries()){
    ctx.fillStyle='#302b2c';ctx.fillRect(width*i,0,width,header);
    ctx.fillStyle='#fff';ctx.fillText(label,width*i+12,22);
    for(const [j,{src,crop}] of images.entries()){
      const img=new Image();
      img.src=src;
      await img.decode();
      const [x,y,w,h]=crop||[0,0,img.width,img.height];
      if(x>=img.width||y>=img.height||x+w<=0||y+h<=0)throw Error('Crop misses '+src);
      const scale=Math.min(width/w,height/h);
      ctx.drawImage(img,x,y,w,h,width*i+(width-w*scale)/2,header+j*height+(height-h*scale)/2,w*scale,h*scale);
    }
  }
  return canvas.toDataURL();
}

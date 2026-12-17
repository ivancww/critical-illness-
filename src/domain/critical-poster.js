// Canvas layout for the same data used by the customer presentation.
const spriteUrl = new URL('../../assets/recovery-scenarios.png', import.meta.url).href;
const fmt = n => 'HK$' + Number(n).toLocaleString('en-HK', {maximumFractionDigits:0});
const months = n => n === null ? '未能估算' : n.toFixed(1) + ' 個月';
function loadSprite() {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('情境圖片未能載入'));
    image.src = spriteUrl;
  });
}
export async function createCriticalPoster(data) {
  const groups = data.groups.filter(g => g.items.length);
  const sprite = groups.length ? await loadSprite() : null;
  const canvas = document.createElement('canvas');
  canvas.width = 1440;
  // Use logical coordinates at half resolution and scale for a sharp export.
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Canvas unavailable');
  const ops = [];
  const rect = (x,y,w,h,color,r=16) => ops.push(ctx => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fill();
  });
  const text = (value,x,y,size,color,weight=400) => ops.push(ctx => {
    ctx.font = weight + ' ' + size + 'px system-ui, sans-serif';
    ctx.fillStyle = color; ctx.fillText(String(value),x,y);
  });
  const wrap = (value,width,size,weight=400) => {
    c.font = weight + ' ' + size + 'px system-ui, sans-serif';
    const lines = []; let line = '';
    for (const char of String(value)) {
      if (line && c.measureText(line+char).width > width) { lines.push(line); line = ''; }
      line += char;
    }
    lines.push(line); return lines;
  };
  const paragraph = (value,x,y,width,size,color,weight=400) => {
    const lines = wrap(value,width,size,weight);
    lines.forEach((line,i) => text(line,x,y+i*(size+7),size,color,weight));
    return lines.length*(size+7);
  };
  const ink='#25365c', muted='#536581', green='#28745f', blue='#4558a2';
  text('AVA  ·  個人保障規劃',36,44,19,blue,600);
  text('個人危疾保障建議',36,91,34,ink,700);
  text('安心休養 · 守護家人 · 保留未來',36,124,19,muted);
  let y = 150;
  for (const group of groups) {
    const cols = group.items.length === 1 ? 1 : 2;
    const gap=12, cardW=(648-gap*(cols-1))/cols;
    const imgW=Math.min(cardW-20,cols === 1 ? 280 : 240), imgH=imgW*0.63;
    const cards = group.items.map(item => ({...item, lines:wrap(item.text,cardW-24,17,600)}));
    const rowHeights = [];
    for (let i=0;i<cards.length;i+=cols) rowHeights.push(imgH+24+Math.max(...cards.slice(i,i+cols).map(v=>v.lines.length))*24);
    const height=48+rowHeights.reduce((a,b)=>a+b,0)+gap*(rowHeights.length-1)+14;
    rect(24,y,672,height,'#ffffff',20);
    text(group.label,40,y+30,20,blue,650);
    let ry=y+42;
    cards.forEach((item,i) => {
      const col=i%cols, row=Math.floor(i/cols);
      if (col === 0 && row > 0) ry += rowHeights[row-1]+gap;
      const x=36+col*(cardW+gap), ix=x+(cardW-imgW)/2;
      const top=ryFor(row);
      ops.push(ctx => {
        const sw=sprite.naturalWidth/4, sh=sprite.naturalHeight/3;
        const cropH=sw*0.63;
        ctx.drawImage(sprite,(item.index%4)*sw,Math.floor(item.index/4)*sh+(sh-cropH)/2,sw,cropH,ix,top,imgW,imgH);
      });
      function ryFor(rowIndex) { return y+42+rowHeights.slice(0,rowIndex).reduce((a,b)=>a+b,0)+rowIndex*gap; }
      item.lines.forEach((line,j)=>text(line,x+8,top+imgH+21+j*24,17,ink,600));
    });
    y+=height+14;
  }
  if (data.result) {
    rect(24,y,672,106,'#ffffff',20);
    text('期望維持',42,y+28,17,muted);
    text(data.months+' 個月',42,y+64,26,blue,700);
    text('期望準備金額',352,y+28,17,muted);
    text(fmt(data.result.required),352,y+64,25,ink,700);
    text('現有安排可支持 '+months(data.currentMonths),42,y+91,16,muted);
    y+=120;
  }
  if (data.plans.length) {
    rect(24,y,672,42,'#e4ebfa',16); text('保障建議',40,y+29,22,ink,700); y+=50;
    for (const plan of data.plans) {
      const rows = [
        '基本保額  '+fmt(plan.sum),
        '年繳保費  '+(plan.quote.status === 'AVAILABLE' ? fmt(plan.quote.annual) : '待確認'),
        '供款年期  '+(plan.id === 'SCE' ? '按續保安排' : plan.term ? plan.term+' 年' : '待確認'),
        plan.id === 'SCE' ? '賠償效果：主要危疾賠償後合約完結。' : '賠償效果：首次合資格賠償後，保費免繳及延續保障按條款啟動。'
      ];
      if (plan.id === 'OYS2') rows.push('癌症合共最多600% · 心臟病／中風合共最多300% · 腦退化首次100%及其後每年6%');
      const lines = rows.map(row=>wrap(row,620,18));
      const h=52+lines.reduce((n,l)=>n+l.length*25+5,0)+12;
      rect(24,y,672,h,'#ffffff',20); text(plan.name,42,y+31,23,plan.id === 'SCE' ? blue : green,700);
      let ty=y+58;
      for (const ls of lines) { for (const line of ls) { text(line,42,ty,18,ink); ty+=25; } ty+=5; }
      y+=h+14;
    }
    rect(24,y,672,88,'#e2f1e9',20);
    text('連同建議保障合共可支持',42,y+28,18,green,600);
    text(months(data.combinedMonths),42,y+65,29,green,700); y+=104;
  }
  y+=12;
  y+=paragraph('月份以每月收入估算生活需要，假設相關危疾保障符合索償條件。保費及保障以正式建議書、保單條款及核保結果為準。',36,y,646,15,muted);
  canvas.height=Math.ceil((y+24)*2);
  c.scale(2,2);
  const bg=c.createLinearGradient(0,0,720,y); bg.addColorStop(0,'#e6ecfb'); bg.addColorStop(0.55,'#f2f6fc'); bg.addColorStop(1,'#e6f2ec');
  c.fillStyle=bg; c.fillRect(0,0,720,canvas.height/2);
  ops.forEach(op=>op(c));
  return new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
}

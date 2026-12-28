import PDFDocument from "pdfkit";
import path from "node:path";
import sharp from "sharp";
import { dateVN, metrics, reportPhase, type Report } from "./data";
import { comparisonRows } from "../comparison";

const navy="#17243B", pink="#AD2059", muted="#526178", pale="#F3F5F9";
const fmt = (n:number|null) => n===null ? "—" : n.toLocaleString("vi-VN",{maximumFractionDigits:2});

// Only embed downsized public images from the project's own storage bucket.
async function thumbnail(src?:string|null) {
  if (!src || !process.env.NEXT_PUBLIC_SUPABASE_URL) return;
  try {
    const url=new URL(src);
    if(url.origin!==new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin ||
      !url.pathname.startsWith("/storage/v1/object/public/artworks/")) return;
    const res=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(3500)});
    if(!res.ok || !res.body || !res.headers.get("content-type")?.startsWith("image/")) return;
    const reader=res.body.getReader();
    const chunks:Uint8Array[]=[];
    let length=0;
    for (;;) {
      const part=await reader.read();
      if(part.done) break;
      length+=part.value.length;
      if(length>4000000) {await reader.cancel();return;}
      chunks.push(part.value);
    }
    return await sharp(Buffer.concat(chunks),{limitInputPixels:24000000})
      .resize(180,140,{fit:"contain",background:"#ffffff"}).jpeg({quality:78}).toBuffer();
  } catch { return; }
}

export async function pdfReport({event,period:p,previous,awards,formats,version,reviews}:Report) {
  const fontDir=path.join(process.cwd(),"node_modules/dejavu-fonts-ttf/ttf");
  const doc=new PDFDocument({size:"A4",margin:0,autoFirstPage:false,
    font:path.join(fontDir,"DejaVuSans.ttf"),info:{Title:"Báo cáo triển lãm · "+event.name,Author:"TDC"}});
  doc.registerFont("body",path.join(fontDir,"DejaVuSans.ttf"));
  doc.registerFont("bold",path.join(fontDir,"DejaVuSans-Bold.ttf"));
  const chunks:Buffer[]=[];
  const result=new Promise<Buffer>((resolve,reject)=>{
    doc.on("data",chunk=>chunks.push(chunk));
    doc.on("end",()=>resolve(Buffer.concat(chunks)));
    doc.on("error",reject);
  });
  const logo=await sharp(path.join(process.cwd(),"public/images/logo-fit-tdc.png")).resize(110,110,{fit:"contain"}).png().toBuffer();
  const text=(value:string,x:number,y:number,w:number,size=10,bold=false,color=navy,height=size*1.6)=>{
    doc.font(bold?"bold":"body").fontSize(size).fillColor(color)
      .text(value.normalize("NFC"),x,y,{width:w,height,ellipsis:true,lineGap:1});
  };
  const box=(x:number,y:number,w:number,h:number,color=pale)=>doc.rect(x,y,w,h).fill(color);
  let y=0,page=0;
  function startPage() {
    doc.addPage();
    doc.image(logo,40,29,{width:36});
    text("TRƯỜNG CAO ĐẲNG CÔNG NGHỆ THỦ ĐỨC",86,32,420,10,true);
    text("Khoa Công nghệ Thông tin",86,48,360,9,false,muted);
    box(40,76,515,1,pink);
    box(40,795,515,1,"#DDE2EA");
    text("TDC   /   "+dateVN(event.generated)+"   ·   Giờ Việt Nam",40,805,410,8,false,muted);
    text("Trang "+(++page),495,805,60,8,true);
    y=93;
    if(page>1) {text(event.name,40,y,515,12,true,pink);y+=28;}
  }
  function room(height:number) {if(y+height>780) startPage();}
  function heading(label:string,height=55) {
    room(height);
    text(label,40,y,515,13,true);
    y+=25;
  }
  function paragraph(value:string) {
    const h=doc.font("body").fontSize(9).heightOfString(value,{width:515,lineGap:1});
    room(h+9);
    text(value,40,y,515,9,false,muted,h+3);
    y+=h+9;
  }
  startPage();
  text(version?"BÁO CÁO TỔNG KẾT TRIỂN LÃM  ·  ĐÃ CHỐT V"+version:"BÁO CÁO TRIỂN LÃM TẠM THỜI",40,y,515,10,true,pink);
  y+=20;
  const titleSize=event.name.length>44?16:22;
  const titleH=doc.font("bold").fontSize(titleSize).heightOfString(event.name,{width:515,lineGap:1});
  text(event.name,40,y,515,titleSize,true,navy,titleH+4);
  y+=titleH+8;
  paragraph(dateVN(p.startsAt)+"  –  "+dateVN(p.endsAt)+"    ·    "+reportPhase(p));
  paragraph("Nhận bài  "+dateVN(event.submission_starts_at)+" – "+dateVN(event.submission_ends_at)
    +"    ·    Bình chọn  "+dateVN(event.voting_starts_at)+" – "+dateVN(event.voting_ends_at));
  if(event.description?.trim()) paragraph(event.description.trim().replace(/\s+/g," "));
  room(90);
  metrics(p).forEach(([label,n],i)=>{
    const x=40+i*131;
    box(x,y,122,61,i===2?"#FCEAF1":pale);
    text(label,x+11,y+9,103,9,false,muted);
    text(fmt(n),x+11,y+25,104,18,true,i===2?pink:navy);
  });
  y+=73;
  const stats=reviews.stats;
  heading("Xét duyệt tác phẩm",82);
  paragraph(`Đã nộp ${fmt(stats.total)}    ·    Đã duyệt ${fmt(stats.approved)}    ·    Chờ duyệt ${fmt(stats.pending)}    ·    Từ chối ${fmt(stats.rejected)}    ·    Đã ẩn ${fmt(stats.hidden)}`);
  paragraph(stats.rate===null ? "Chưa có bài được duyệt hoặc bị từ chối để tính tỷ lệ duyệt."
    : `Tỷ lệ duyệt ${fmt(stats.rate)}% trên ${fmt(stats.approved+stats.rejected)} bài đang ở trạng thái đã duyệt hoặc từ chối.`);
  if(!p.days) paragraph("Sự kiện chưa khai mạc. Chưa có số liệu trưng bày.");
  else {
    paragraph(formats.map(f=>f.name+"  "+fmt(f.count)).join("     /     "));
    if(p.downloads===null) paragraph("Dấu — biểu thị dữ liệu chưa đầy đủ. Kỳ này chưa ghi nhận lượt tải từ đầu.");
    heading("Phân bố chủ đề",80);
    const max=Math.max(1,...p.themes.map(t=>t.count));
    if(!p.themes.length) paragraph("Chưa có tác phẩm công khai.");
    for(const t of p.themes) {
      room(26);
      text(t.name,40,y,204,9,false,navy,24);
      box(253,y+4,252,7);
      box(253,y+4,252*t.count/max,7,pink);
      text(fmt(t.count),515,y,40,9,true);
      y+=26;
    }
    paragraph("Một tác phẩm có thể thuộc nhiều chủ đề. Mỗi bộ sưu tập tính là một tác phẩm.");
    heading("Tương tác trong kỳ",168);
    const slots=Math.min(24,p.days);
    const bins=Array.from({length:slots},(_,i)=>{
      const from=Math.floor(i*p.days/slots), to=Math.floor((i+1)*p.days/slots);
      const part=p.daily.slice(from,to);
      return {day:from+1,votes:part.reduce((s,d)=>s+d.votes,0),
        downloads:part.every(d=>d.downloads!==null)?part.reduce((s,d)=>s+(d.downloads??0),0):null};
    });
    const peak=Math.max(1,...bins.flatMap(b=>[b.votes,b.downloads??0]));
    const step=486/slots;
    for(const n of [0,peak]){
      box(68,y+74-n/peak*70,487,0.6,"#DDE2EA");
      text(fmt(n),40,y+68-n/peak*70,28,8,false,muted);
    }
    bins.forEach((b,i)=>{
      const x=68+(i+0.5)*step,w=Math.min(14,step*0.35);
      [b.votes,b.downloads].forEach((n,j)=>{
        if(n) box(x+(j?1:-w-1),y+74-70*n/peak,w,70*n/peak,j?navy:pink);
      });
      if(i%Math.ceil(slots/12)===0) text("N"+b.day,x-8,y+81,36,8,false,muted);
    });
    y+=102;
    text("●  Bình chọn",40,y,110,9,true,pink);
    if(bins.some(b=>b.downloads!==null)) text("●  Lượt tải",160,y,110,9,true);
    y+=20;
    paragraph(slots===p.days?"N1 là 24 giờ đầu từ lúc khai mạc. Chỉ tính phiếu còn hiệu lực trong kỳ.":"Các cột gộp theo nhóm ngày. Nhãn là ngày đầu của nhóm tính từ lúc khai mạc.");
  }
  if(previous) {
    heading("So sánh với kỳ trước",233);
    paragraph(previous.name+"   ·   "+dateVN(previous.startsAt)+" – "+dateVN(previous.endsAt));
    const rows=comparisonRows([previous,p]);
    [["Chỉ số","Kỳ trước","Kỳ này","Thay đổi"],...rows.map(r=>[r.label,fmt(r.first),fmt(r.second),r.change===null?"—":(r.change>0?"+":"")+fmt(r.change)+"%"])].forEach((row,i)=>{
      room(22);
      if(i%2===0) box(40,y,515,22,i===0?navy:pale);
      row.forEach((v,j)=>text(v,[49,242,348,452][j],y+5,j===0?186:97,9,i===0,i===0?"#ffffff":navy));
      y+=22;
    });
    y+=15;
  }
  heading("Kết quả giải thưởng",awards.length ? 174 : 100);
  if(!event.award_results) paragraph(event.prizes?.length===0?"Sự kiện không trao giải.":"Ban tổ chức chưa công bố kết quả trao giải.");
  else {
    paragraph("Công bố lúc "+dateVN(event.award_results.publishedAt)+". Số phiếu chốt giải có thể khác số phiếu ghi nhận trong kỳ.");
    if(!awards.length) paragraph("Không có tác phẩm nhận giải.");
    const images=new Map<string,Buffer|undefined>();
    const urls=[...new Set(awards.map(a=>a.work?.image).filter((s):s is string=>!!s))].slice(0,24);
    for(let i=0;i<urls.length;i+=6) await Promise.all(urls.slice(i,i+6).map(async url=>images.set(url,await thumbnail(url))));
    for(const a of awards) {
      room(108);
      const image=images.get(a.work?.image??"");
      if(image) doc.image(image,40,y+5,{width:90});
      const x=image?143:40;
      text(a.prize.name,x,y,555-x,10,true,pink,26);
      text(a.work?.title??"Tác phẩm đã gỡ",x,y+27,555-x,11,true,navy,29);
      text((a.work?.author_name??"")+"   ·   "+fmt(a.votes)+" phiếu",x,y+57,555-x,9,false,muted);
      text(a.prize.value,x,y+74,555-x,8,false,muted,24);
      y+=108;
    }
  }
  room(54);
  text("BAN TỔ CHỨC",428,y+20,126,10,true);
  doc.end();
  return result;
}

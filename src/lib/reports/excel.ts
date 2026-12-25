import ExcelJS from "exceljs";
import { dateVN, metrics, reportPhase, type Report } from "./data";

const navy="FF202239", pink="FFB5235D", white="FFFFFFFF";
const fill = (argb:string):ExcelJS.Fill => ({type:"pattern",pattern:"solid",fgColor:{argb}});
type Value = string | number | null | undefined | Date;
const local = (d:Date) => new Date(d.getTime()+7*3600000);
const absent = "Chưa có dữ liệu";

export async function excelReport({event,period,works,ranking,awards,formats}:Report) {
  const book = new ExcelJS.Workbook();
  book.creator="Khoa Công nghệ Thông tin · TDC";
  book.created=event.generated;
  const sheet = (name:string, note:string, headers:string[], widths:number[], rows:Value[][]) => {
    const ws=book.addWorksheet(name,{
      views:[{state:"frozen",ySplit:4,showGridLines:false}],
      pageSetup:{paperSize:9,orientation:"landscape",fitToPage:true,fitToWidth:1,fitToHeight:0,printTitlesRow:"1:4"},
    });
    ws.columns=widths.map(width=>({width}));
    const span = (n:number,content:string,bg:string,size:number) => {
      ws.mergeCells(n,1,n,widths.length);
      const cell=ws.getCell(n,1);
      cell.value=content;
      cell.fill=fill(bg);
      cell.font={name:"Calibri",size,bold:n===1,color:{argb:n===1?white:navy}};
      cell.alignment={vertical:"middle",indent:1,wrapText:true};
      ws.getRow(n).height=Math.max(26,Math.ceil(content.length/(widths.reduce((a,b)=>a+b)*0.62))*22+10);
    };
    span(1,name.toUpperCase()+"   /   "+event.name,navy,15);
    span(2,note,"FFFCEAF1",11);
    span(3,"TDC   ·   "+dateVN(period.startsAt)+" – "+dateVN(period.endsAt)+"   ·   Xuất "+dateVN(event.generated)+" (GMT+7)","FFF2F3F8",10);
    const head=ws.addRow(headers);
    head.height=30;
    head.eachCell(cell=>{
      cell.fill=fill(pink);
      cell.font={name:"Calibri",bold:true,color:{argb:white},size:11};
      cell.alignment={vertical:"middle",indent:1,wrapText:true};
    });
    for (const [i,values] of rows.entries()) {
      const row=ws.addRow(values.map(v=>v instanceof Date ? local(v) : v ?? ""));
      let lines=1;
      row.eachCell((cell,col)=>{
        const value=values[col-1];
        const numeric=typeof value==="number";
        cell.font={name:"Calibri",size:11,color:{argb:navy},bold:col===1};
        cell.alignment={vertical:"middle",horizontal:numeric?"right":"left",wrapText:true,indent:1};
        cell.fill=fill(i%2?"FFF4F5F9":white);
        if(value instanceof Date) cell.numFmt="dd/mm/yyyy hh:mm";
        if(numeric) cell.numFmt="#,##0";
        if(typeof value==="string") lines=Math.max(lines,value.split("\n").reduce((n,line)=>n+Math.max(1,Math.ceil(line.length/(widths[col-1]*0.82))),0));
      });
      row.height=Math.min(400,lines*16+10);
    }
    if(rows.length) ws.autoFilter={from:{row:4,column:1},to:{row:rows.length+4,column:headers.length}};
    else span(5,"Chưa có dữ liệu","FFF4F5F9",11);
  };
  const official=event.award_results;
  sheet("Tổng quan","Thống kê trong thời gian tổ chức. Dấu — biểu thị chỉ số chưa được ghi nhận đầy đủ.",
    ["Nội dung","Giá trị","Diễn giải"],[26,32,62],[
      ["Trạng thái",reportPhase(period),event.description],
      ["Nhận tác phẩm",dateVN(event.submission_starts_at),"Đến "+dateVN(event.submission_ends_at)],
      ["Bình chọn",dateVN(event.voting_starts_at),"Đến "+dateVN(event.voting_ends_at)],
      ...metrics(period).map(([label,n],i)=>[label,n??"—",["Bài đang công khai đã duyệt trong hoặc trước kỳ","Gộp theo tên tác giả","Phiếu còn hiệu lực, loại trừ điểm mẫu","Mỗi ảnh hoặc tệp ZIP tính một lượt"][i]]),
      ...formats.map(f=>[f.name,period.days?f.count:"—","Hình thức tác phẩm"]),
      ["Kết quả",official?"Đã công bố":"Chưa công bố",official?dateVN(official.publishedAt):""],
    ]);
  sheet("Tác phẩm","Danh sách nội bộ gồm mọi trạng thái ngoài bản nháp. Thông tin duyệt là quyết định gần nhất.",
    ["STT","Tác phẩm","Tác giả","MSSV","Hình thức","Chủ đề","Trạng thái","Nơi trưng bày","Ngày nộp","Ngày xét duyệt","Người xét duyệt","Lý do từ chối"],
    [10,40,28,18,19,32,18,28,24,24,26,46],works.map((w,i)=>[i+1,w.title,w.author_name,w.student_id,w.format,w.themes,w.status,w.location,w.created_at,w.reviewed_at,w.reviewer,w.rejection_reason]));
  sheet("Bình chọn",official?"Thứ hạng và số phiếu theo kết quả đã công bố. Cột cuối là phiếu thực tế trong kỳ.":"Xếp hạng tạm tính từ phiếu thực tế trong kỳ, chưa phải kết quả trao giải.",
    ["Hạng","Tác phẩm","Tác giả",official?"Phiếu chốt":"Phiếu tạm tính","Phiếu thực tế"],[13,46,32,24,22],
    ranking.map(r=>[r.rank,r.work?.title??"Tác phẩm đã gỡ",r.work?.author_name,r.votes,r.work?.votes]));
  sheet("Giải thưởng",official?"Kết quả công bố lúc "+dateVN(official.publishedAt):"Chưa công bố kết quả trao giải",
    ["Giải","Tác phẩm","Tác giả","Cách xét","Phiếu chốt","Phần thưởng"],[26,40,28,24,18,36],
    awards.map(a=>[a.prize.name,a.work?.title??"Tác phẩm đã gỡ",a.work?.author_name,a.prize.method==="JURY"?"Hội đồng":"Bình chọn",a.votes,a.prize.value]));
  sheet("Tương tác","Mỗi ngày tính 24 giờ từ lúc khai mạc, ngày cuối có thể ngắn hơn.",
    ["Ngày thứ","Bắt đầu","Đến","Bình chọn","Lượt tải"],[16,26,26,18,24],period.daily.map(d=>{
      const start=Date.parse(period.startsAt)+(d.day-1)*86400000;
      return [d.day,new Date(start),new Date(Math.min(start+86400000,Date.parse(period.endsAt),event.generated.getTime())),d.votes,d.downloads??absent];
    }));
  sheet("Chủ đề","Một tác phẩm có thể thuộc nhiều chủ đề. Tỷ lệ tính theo tổng lượt gắn.",
    ["Chủ đề","Số tác phẩm","Tỷ lệ lượt gắn"],[52,24,24],period.themes.map(t=>[t.name,t.count,null]));
  const themes=book.getWorksheet("Chủ đề")!;
  const total=period.themes.reduce((s,t)=>s+t.count,0);
  period.themes.forEach((t,i)=>{
    const cell=themes.getCell(i+5,3);
    cell.value={formula:`IFERROR(B${i+5}/SUM($B$5:$B$${4+period.themes.length}),0)`,result:t.count/total};
    cell.numFmt="0.0%";
  });
  return book.xlsx.writeBuffer();
}

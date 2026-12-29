import ExcelJS from "exceljs";
import type { ExcelSheet } from "./sheets";
import { departmentCounts, dateVN, metrics, reportPhase, type Report } from "./data";

const navy="FF202239", pink="FFB5235D", white="FFFFFFFF";
const fill = (argb:string):ExcelJS.Fill => ({type:"pattern",pattern:"solid",fgColor:{argb}});
type Value = string | number | null | undefined | Date;
const local = (d:Date) => new Date(d.getTime()+7*3600000);


export async function excelReport({event,period,works,ranking,formats,version,reviewCounts,byStudentId,reviews}:Report, selected:ExcelSheet) {
  const stats=reviews.stats;
  const historyNote=stats.partial ? "Lịch sử chưa đầy đủ. Chỉ tính lượt đã ghi nhận, dấu — là thiếu dữ liệu." : "Theo lịch sử xét duyệt";
  const book = new ExcelJS.Workbook();
  book.creator="Trường Cao đẳng Công nghệ Thủ Đức";
  book.created=event.generated;
  const sheet = (note:string, headers:string[], widths:number[], rows:Value[][]) => {
    const name=selected.name;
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
    const stamp=version ? "Đã chốt v"+version+" · " : "Tạm thời · ";
    span(3,"TDC   ·   "+dateVN(period.startsAt)+" – "+dateVN(period.endsAt)+"   ·   "+stamp+dateVN(event.generated)+" (GMT+7)","FFF2F3F8",10);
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
        if(numeric) cell.numFmt=values[0]==="Tỷ lệ duyệt" ? "0.0%" : "#,##0";
        if(typeof value==="string") lines=Math.max(lines,value.split("\n").reduce((n,line)=>n+Math.max(1,Math.ceil(line.length/(widths[col-1]*0.82))),0));
      });
      row.height=Math.min(400,lines*16+10);
    }
    if(rows.length) ws.autoFilter={from:{row:4,column:1},to:{row:rows.length+4,column:headers.length}};
    else span(5,"Chưa có dữ liệu","FFF4F5F9",11);
  };
  const official=event.award_results;
  if (selected.id==="overview") sheet("Thống kê trong thời gian tổ chức. Dấu — biểu thị chỉ số chưa được ghi nhận đầy đủ.",
    ["Nội dung","Giá trị","Diễn giải"],[26,32,62],[
      ["Trạng thái",reportPhase(period),event.description],
      ["Nhận tác phẩm",dateVN(event.submission_starts_at),"Đến "+dateVN(event.submission_ends_at)],
      ["Bình chọn",dateVN(event.voting_starts_at),"Đến "+dateVN(event.voting_ends_at)],
      ...metrics(period).map(([label,n],i)=>[label,n??"—",["Bài đang công khai đã duyệt trong hoặc trước kỳ",byStudentId?"Gộp theo MSSV, dùng họ tên cho bài thiếu MSSV":"Gộp theo tên tác giả","Phiếu còn hiệu lực, loại trừ điểm mẫu","Mỗi ảnh hoặc tệp ZIP tính một lượt"][i]]),
      ...formats.map(f=>[f.name,period.days?f.count:"—","Hình thức tác phẩm"]),
      ...departmentCounts(works).map(([name,count])=>[name,count,"Bài đã nộp theo khoa"]),
      ["Tổng bài đã nộp",stats.total,"Không tính bản nháp"],
      ...["Đã duyệt","Chờ duyệt","Từ chối","Đã ẩn"].map(label=>[label,reviewCounts[label]??0,"Trạng thái bài đã nộp"]),
      ["Tỷ lệ duyệt",stats.rate===null ? "—" : stats.rate/100,"Đã duyệt / (đã duyệt + từ chối)"],
      ["Tổng lượt xử lý",stats.approvals===null && stats.rejections===null ? "—" : (stats.approvals??0)+(stats.rejections??0),historyNote],
      ["Lượt duyệt",stats.approvals??"—","Số lần duyệt đã ghi nhận"],
      ["Lượt từ chối",stats.rejections??"—","Tính cả những lần từ chối trước"],
      ["Bài từng bị từ chối",stats.everRejected??"—","Mỗi bài tính một lần"],
      ["Bài đã nộp lại",stats.resubmitted??"—","Mỗi bài tính một lần"],
      ["Lượt nộp lại",stats.resubmissions??"—","Tính từng lần nộp lại sau khi bị từ chối"],
      ["Bài được duyệt sau khi nộp lại",stats.approvedAfterResubmission??"—","Mỗi bài tính một lần"],
      ["Kết quả",official?"Đã công bố":event.prizes?.length===0?"Không trao giải":"Chưa công bố",official?dateVN(official.publishedAt):""],
    ]);
  else if (selected.id==="artworks") sheet("Danh sách nội bộ ngoài bản nháp. Thông tin duyệt là quyết định gần nhất. "+historyNote,
    ["STT","Tác phẩm","Tác giả","MSSV","Khoa","Hình thức","Chủ đề","Trạng thái","Nơi trưng bày","Ngày nộp","Ngày xét duyệt","Người xét duyệt","Lý do từ chối","Số lần từ chối","Số lần nộp lại"],
    [10,40,28,18,28,19,32,18,28,24,24,26,46,20,20],works.map((w,i)=>[
      i+1,w.title,w.author_name,w.student_id,w.department ?? "Chưa ghi nhận khoa",w.format,w.themes,w.status,w.location,w.created_at,w.reviewed_at,w.reviewer,w.rejection_reason,
      reviews.counts[w.id]?.rejections??"—", reviews.counts[w.id]?.resubmissions??"—",
    ]));
  else sheet(official?"Thứ hạng và số phiếu theo kết quả đã công bố. Cột cuối là phiếu thực tế trong kỳ.":version?"Thứ hạng và số phiếu tại thời điểm chốt số liệu.":"Xếp hạng tạm tính từ phiếu thực tế trong kỳ, chưa phải kết quả trao giải.",
    ["Hạng","Tác phẩm","Tác giả","Khoa",official||version?"Phiếu chốt":"Phiếu tạm tính","Phiếu thực tế"],[13,46,32,28,24,22],
    ranking.map(r=>[r.rank,r.work?.title??"Tác phẩm đã gỡ",r.work?.author_name,r.work?.department ?? "Chưa ghi nhận khoa",r.votes,r.work?.votes]));
  return book.xlsx.writeBuffer();
}

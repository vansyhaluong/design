export const excelSheets = [
  { id: "overview", name: "Tổng quan", description: "Thông tin sự kiện và các chỉ số tổng hợp" },
  { id: "artworks", name: "Tác phẩm", description: "Tài liệu nội bộ có mã sinh viên và thông tin xét duyệt" },
  { id: "votes", name: "Bình chọn", description: "Thứ hạng và số phiếu của từng tác phẩm" },
] as const;

export type ExcelSheet = (typeof excelSheets)[number];

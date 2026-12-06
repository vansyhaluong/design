export interface StudentBioMeta {
  major: string;
  cohort: string;
  bio: string;
  specialty: string;
  hometown: string;
  portfolioHandle: string;
  portraitUrl: string;
}

export const STUDENT_PROFILES: Record<string, StudentBioMeta> = {
  "Phạm Gia Hân": {
    major: "Thiết kế Đồ họa · K22",
    cohort: "Khóa 2022 – 2026",
    bio: "Theo đuổi ngôn ngữ đồ họa in ấn thủ công và Risograph. Các đồ án tập trung khai thác tương phản chữ mạnh kết hợp cấu trúc thị giác đương đại của đô thị.",
    specialty: "Risograph · Poster",
    hometown: "TP. Hồ Chí Minh",
    portfolioHandle: "@giahan.design",
    portraitUrl: "/images/authors/top-author-1.jpg",
  },
  "Hoàng Ngọc Diệp": {
    major: "Thiết kế Biên tập · K22",
    cohort: "Khóa 2022 – 2026",
    bio: "Chuyên thiết kế ấn phẩm nghệ thuật, sách ảnh và hệ thống lưới biên tập tối giản với sự chăm chút cho chất liệu giấy và kỹ thuật đóng gáy thủ công.",
    specialty: "Editorial · Book Design",
    hometown: "Đà Lạt",
    portfolioHandle: "@ngocdiep.studio",
    portraitUrl: "/images/login-posters/poster-8.webp",
  },
  "Trần Thảo Vy": {
    major: "Chỉ đạo Nghệ thuật · K22",
    cohort: "Khóa 2022 – 2026",
    bio: "Kết hợp giữa thời trang cấu trúc và thiết kế áp phích triển lãm, hướng đến những bố cục tối giản nhưng giàu kịch tính về tỷ lệ và sắc độ.",
    specialty: "Art Direction · Fashion",
    hometown: "Đà Nẵng",
    portfolioHandle: "@thaovy.art",
    portraitUrl: "/images/login-posters/poster-8.webp",
  },
  "Nguyễn Minh Khôi": {
    major: "Đồ họa Truyền thông · K22",
    cohort: "Khóa 2022 – 2026",
    bio: "Yêu thích các thử nghiệm màu sắc chuyển sắc và hệ thống nhận diện thị giác cho sự kiện âm nhạc, sân khấu và triển lãm nghệ thuật.",
    specialty: "Branding · Chromatic",
    hometown: "TP. Hồ Chí Minh",
    portfolioHandle: "@minhkhoi.works",
    portraitUrl: "/images/login-posters/poster-1.webp",
  },
  "Võ Đức Anh": {
    major: "Typography Thực nghiệm · K23",
    cohort: "Khóa 2023 – 2027",
    bio: "Khám phá giới hạn của con chữ chuyển động, hiệu ứng bán sắc và phong cách đồ họa Brutalist trên các ấn phẩm áp phích khổ lớn.",
    specialty: "Kinetic Type · Poster",
    hometown: "Hà Nội",
    portfolioHandle: "@ducanh.type",
    portraitUrl: "/images/login-posters/poster-1.webp",
  },
};

export function getStudentBioMeta(
  studentName: string,
  fallbackCategory: string,
  fallbackImageUrl: string
): StudentBioMeta {
  const matched = STUDENT_PROFILES[studentName];
  if (matched) return matched;

  const slug = studentName
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "");

  return {
    major: "Thiết kế Đồ họa · TDC",
    cohort: "Triển lãm 2026",
    bio: `Sinh viên ngành Thiết kế Đồ họa tại Đồ Họa TDC, tập trung phát triển các tác phẩm sáng tạo thuộc mảng ${fallbackCategory}.`,
    specialty: fallbackCategory,
    hometown: "TP. Hồ Chí Minh",
    portfolioHandle: `@${slug || "tdc.student"}`,
    portraitUrl: fallbackImageUrl,
  };
}

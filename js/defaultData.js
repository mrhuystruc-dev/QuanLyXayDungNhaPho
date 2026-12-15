// ============================================================================
// DỮ LIỆU MẪU CHUẨN XÂY DỰNG NHÀ PHỐ (6 GIAI ĐOẠN)
// ============================================================================

window.APP_CONSTANTS = {
  STATUS: {
    not_started: {
      key: 'not_started',
      label: 'Chưa làm',
      shortLabel: 'Chưa làm',
      badgeClass: 'status-not-started',
      next: 'in_progress'
    },
    in_progress: {
      key: 'in_progress',
      label: 'Đang thi công',
      shortLabel: 'Đang làm',
      badgeClass: 'status-in-progress',
      next: 'approved'
    },
    approved: {
      key: 'approved',
      label: 'Đã nghiệm thu đạt',
      shortLabel: 'Đã đạt',
      badgeClass: 'status-approved',
      next: 'not_started'
    }
  },
  PDF_CATEGORIES: [
    { key: 'kien_truc', label: 'Kiến trúc', color: '#1E5B88', bg: '#E0F2FE' },
    { key: 'ket_cau', label: 'Kết cấu', color: '#B45309', bg: '#FEF3C7' },
    { key: 'me', label: 'Điện nước M&E', color: '#047857', bg: '#D1FAE5' },
    { key: 'hoan_cong', label: 'Hoàn công', color: '#6D28D9', bg: '#EDE9FE' }
  ],
  STAGE_COLORS: [
    '#0F3D5E', // GĐ 1: Xanh navy
    '#2563EB', // GĐ 2: Xanh dương
    '#D97706', // GĐ 3: Cam kỹ thuật
    '#059669', // GĐ 4: Xanh ngọc
    '#7C3AED', // GĐ 5: Tím nội thất
    '#0891B2'  // GĐ 6: Xanh cyan hoàn công
  ]
};

window.DEFAULT_PROJECT = {
  id: 'main_project',
  name: 'Nhà phố 1 trệt 2 lầu & sân thượng (5m × 20m)',
  address: 'Quận Bình Thạnh, TP. Hồ Chí Minh',
  owner: 'Gia đình Anh Minh',
  contractor: 'Công ty TNHH Xây dựng Kiến Tạo',
  scale: '320 m² sàn (1 trệt, 2 lầu, tum thang)',
  startDate: '2026-09-01',
  targetEndDate: '2027-03-30',
  syncedEstimateBudget: null,
  useSyncedEstimateBudget: false,
  updatedAt: new Date().toISOString()
};

window.ESTIMATE_PACKAGES = [
  { key: 'tho', label: 'Gói Phần thô & Nhân công HT', unitPrice: 3800000 },
  { key: 'tron_goi', label: 'Gói Xây nhà trọn gói (Tiêu chuẩn)', unitPrice: 6500000 },
  { key: 'cao_cap', label: 'Gói Trọn gói Khá / Cao cấp', unitPrice: 7800000 }
];

window.DEFAULT_ROUGH_ESTIMATE = {
  packageKey: 'tron_goi',
  defaultUnitPrice: 6500000,
  rows: [
    { id: 'est_1', name: 'Móng (Ép cọc / Móng băng)', area: 100, factor: 50, unitPrice: 6500000 },
    { id: 'est_2', name: 'Tầng trệt', area: 100, factor: 100, unitPrice: 6500000 },
    { id: 'est_3', name: 'Lầu 1', area: 105, factor: 100, unitPrice: 6500000 },
    { id: 'est_4', name: 'Lầu 2', area: 105, factor: 100, unitPrice: 6500000 },
    { id: 'est_5', name: 'Sân thượng & Tum thang', area: 65, factor: 50, unitPrice: 6500000 },
    { id: 'est_6', name: 'Mái BTCT / Mái tôn chống thấm', area: 65, factor: 40, unitPrice: 6500000 }
  ]
};

window.DEFAULT_STAGES = [
  {
    id: 'stage_1',
    order: 1,
    code: 'GĐ 1',
    name: 'Xin phép xây dựng & Pháp lý',
    shortName: 'Pháp lý & GPXD',
    description: 'Hoàn tất thủ tục pháp lý, giấy phép xây dựng, đo đạc ranh đất và cam kết an toàn với các hộ liền kề trước khi khởi công.',
    color: '#0F3D5E',
    linkedPdfIds: [],
    transitionNote:
      '• Kiểm tra khớp tọa độ ranh đất thực tế với Sổ hồng và bản vẽ xin phép xây dựng (khoảng lùi trước/sau, mật độ xây dựng, chiều cao tầng).\n' +
      '• Chụp ảnh & quay video hiện trạng tường/nền nhà 2 bên liền kề có chữ ký xác nhận để tránh tranh chấp khi ép cọc.\n' +
      '• Chỉ chốt hồ sơ thiết kế kỹ thuật (GĐ 2) khi mật độ, ban công và cao độ tầng đã khớp GPXD được duyệt.'
  },
  {
    id: 'stage_2',
    order: 2,
    code: 'GĐ 2',
    name: 'Thiết kế kỹ thuật',
    shortName: 'Thiết kế KT',
    description: 'Triển khai bản vẽ thi công chi tiết Kiến trúc, Kết cấu, Điện nước M&E, phối cảnh 3D và bảng dự toán khối lượng.',
    color: '#2563EB',
    linkedPdfIds: [],
    transitionNote:
      '• Chồng lớp (overlay) bản vẽ Kiến trúc – Kết cấu – M&E để tránh dầm cắt qua ống thoát phân, hộp gen hoặc cửa đi.\n' +
      '• Chốt vị trí hố pít thang máy, nguồn điện 3 pha, vị trí tủ điện tổng, bể phốt, bể nước ngầm và hố ga trước khi ép cọc.\n' +
      '• In tối thiểu 2 bộ bản vẽ A3 đã ký duyệt để lưu ngoài công trình và đối chiếu nghiệm thu phần thô.'
  },
  {
    id: 'stage_3',
    order: 3,
    code: 'GĐ 3',
    name: 'Thi công phần thô & Nhân công hoàn thiện',
    shortName: 'Phần thô & NC',
    description: 'Ép cọc, làm móng, khung bê tông cốt thép các tầng, xây tô tường, chống thấm, đi âm hệ thống điện nước và nhân công hoàn thiện.',
    color: '#D97706',
    linkedPdfIds: [],
    transitionNote:
      '• Trước khi đổ bê tông sàn: kiểm tra ống chờ cấp thoát nước xuyên sàn, ống điện âm sàn, thép tăng cường gối/lỗ mở cầu thang & giếng trời, cao độ cos ±0.000 chuẩn vỉa hè.\n' +
      '• Trước khi tô trát: nghiệm thu thử áp lực đường ống cấp nước (≥ 6 bar trong 24h) và chụp ảnh toàn bộ đường đi dây điện/ống nước âm tường để lưu hồ sơ tránh khoan trúng sau này.\n' +
      '• Chống thấm sàn WC, ban công, sân thượng phải ngâm nước thử tối thiểu 48 giờ và kiểm tra không thấm trần tầng dưới trước khi cán nền ốp lát (GĐ 4).'
  },
  {
    id: 'stage_4',
    order: 4,
    code: 'GĐ 4',
    name: 'Vật tư hoàn thiện',
    shortName: 'Vật tư HT',
    description: 'Cung cấp và lắp đặt vật liệu hoàn thiện: gạch ốp lát, đá tự nhiên, cửa, thiết bị vệ sinh, đèn, sơn nước, lan can, thang máy.',
    color: '#059669',
    linkedPdfIds: [],
    transitionNote:
      '• Kiểm tra mã lô (batch/tonality) gạch ốp lát để tránh lệch màu; chừa mạch ron đều và kiểm tra độ dốc thoát nước sàn WC về phễu thu.\n' +
      '• Đo kích thước thực tế ô chờ cửa sau khi tô cạnh và đo kích thước ô tường bếp sau khi ốp gạch rồi mới chốt sản xuất nội thất (GĐ 5).\n' +
      '• Sơn lót và 1 lớp sơn phủ trước khi lắp nội thất; giữ lại 1 lớp sơn hoàn thiện cuối để dặm vá sau khi thợ mộc lắp đặt xong.'
  },
  {
    id: 'stage_5',
    order: 5,
    code: 'GĐ 5',
    name: 'Nội thất',
    shortName: 'Nội thất',
    description: 'Sản xuất và lắp đặt đồ gỗ nội thất may đo, tủ bếp, tủ áo, giường, bàn ghế, rèm cửa và các thiết bị điện tử gia dụng.',
    color: '#7C3AED',
    linkedPdfIds: [],
    transitionNote:
      '• Kiểm tra đúng mã ván gỗ (MDF lõi xanh chống ẩm, bề mặt Melamine/Acrylic) và phụ kiện bản lề giảm chấn trước khi lắp đặt tại công trình.\n' +
      '• Lót bìa carton/xốp bảo vệ sàn gạch, mặt đá cầu thang và cửa gỗ trong suốt quá trình vận chuyển nội thất lên các tầng.\n' +
      '• Nghiệm thu vận hành thử bếp từ, máy hút mùi, máy lạnh, đóng mở êm các cánh tủ trước khi chuyển sang vệ sinh & hoàn công (GĐ 6).'
  },
  {
    id: 'stage_6',
    order: 6,
    code: 'GĐ 6',
    name: 'Hoàn công & Bàn giao',
    shortName: 'Hoàn công',
    description: 'Đo vẽ bản vẽ hiện trạng hoàn công, thực hiện thủ tục cập nhật tài sản lên sổ hồng, vệ sinh công nghiệp và bàn giao nhà.',
    color: '#0891B2',
    linkedPdfIds: [],
    transitionNote:
      '• Tập hợp đầy đủ bộ hồ sơ hoàn công: GPXD, hợp đồng thi công, biên bản nghiệm thu hoàn thành công trình, bản vẽ hoàn công, hóa đơn VAT (nếu có).\n' +
      '• Bàn giao đầy đủ sơ đồ đấu nối tủ điện (dán nhãn từng CB), vị trí van khóa nước tổng từng tầng, phiếu bảo hành thiết bị và giữ lại tiền bảo hành (thường 3-5%) theo hợp đồng.'
  }
];

window.DEFAULT_ITEMS = [
  // ===================== GIAI ĐOẠN 1 =====================
  {
    id: 'item_1_1',
    stageId: 'stage_1',
    order: 1,
    name: 'Thiết kế sơ bộ & phương án mặt bằng xin phép',
    unit: 'Gói',
    quantity: 1,
    estimatedCost: 15000000,
    actualCost: 15000000,
    paidAmount: 15000000,
    status: 'approved',
    technicalNote: 'Đảm bảo đúng mật độ xây dựng cho phép, khoảng lùi ban công và chiều cao tầng theo quy hoạch quận.',
    linkedPdfIds: []
  },
  {
    id: 'item_1_2',
    stageId: 'stage_1',
    order: 2,
    name: 'Đo đạc hiện trạng khu đất & cắm mốc ranh giới',
    unit: 'Hồ sơ',
    quantity: 1,
    estimatedCost: 6000000,
    actualCost: 5500000,
    paidAmount: 5500000,
    status: 'approved',
    technicalNote: 'Đối chiếu kích thước thực tế 4 cạnh đất với sổ hồng, xác định mốc lộ giới chuẩn.',
    linkedPdfIds: []
  },
  {
    id: 'item_1_3',
    stageId: 'stage_1',
    order: 3,
    name: 'Lệ phí & dịch vụ xin Giấy phép xây dựng (GPXD)',
    unit: 'Hồ sơ',
    quantity: 1,
    estimatedCost: 25000000,
    actualCost: 27500000,
    paidAmount: 27500000,
    status: 'approved',
    technicalNote: 'Phát sinh chi phí thẩm tra bản vẽ kết cấu và điều chỉnh mật độ ban công tầng 2.',
    linkedPdfIds: []
  },
  {
    id: 'item_1_4',
    stageId: 'stage_1',
    order: 4,
    name: 'Khảo sát hiện trạng & cam kết công trình liền kề',
    unit: 'Gói',
    quantity: 2,
    estimatedCost: 4000000,
    actualCost: 3500000,
    paidAmount: 3500000,
    status: 'approved',
    technicalNote: 'Lập biên bản kèm ảnh chụp vết nứt cũ (nếu có) với 2 hộ giáp ranh trái & phải, gửi phường xác nhận.',
    linkedPdfIds: []
  },
  {
    id: 'item_1_5',
    stageId: 'stage_1',
    order: 5,
    name: 'Thông báo khởi công, lắp đồng hồ điện/nước thi công',
    unit: 'Gói',
    quantity: 1,
    estimatedCost: 8000000,
    actualCost: 7800000,
    paidAmount: 7800000,
    status: 'approved',
    technicalNote: 'Nộp thông báo khởi công trước ít nhất 3 ngày làm việc; lắp bảng thông tin công trình theo quy định.',
    linkedPdfIds: []
  },

  // ===================== GIAI ĐOẠN 2 =====================
  {
    id: 'item_2_1',
    stageId: 'stage_2',
    order: 1,
    name: 'Hồ sơ thiết kế Kiến trúc chi tiết thi công',
    unit: 'm²',
    quantity: 320,
    estimatedCost: 32000000,
    actualCost: 32000000,
    paidAmount: 32000000,
    status: 'approved',
    technicalNote: 'Kiểm tra kỹ kích thước thông thủy cửa (theo thước Lỗ Ban nếu cần), bậc cầu thang (số bậc lẻ) và cao độ trần.',
    linkedPdfIds: []
  },
  {
    id: 'item_2_2',
    stageId: 'stage_2',
    order: 2,
    name: 'Hồ sơ thiết kế Kết cấu (móng, cột, dầm, sàn)',
    unit: 'm²',
    quantity: 320,
    estimatedCost: 22400000,
    actualCost: 22400000,
    paidAmount: 22400000,
    status: 'approved',
    technicalNote: 'Lưu ý tính toán tải trọng thang máy gia đình, bể nước mái và vị trí cột không lấn vào không gian phòng.',
    linkedPdfIds: []
  },
  {
    id: 'item_2_3',
    stageId: 'stage_2',
    order: 3,
    name: 'Hồ sơ thiết kế Điện nước M&E, mạng & chống sét',
    unit: 'm²',
    quantity: 320,
    estimatedCost: 16000000,
    actualCost: 18000000,
    paidAmount: 18000000,
    status: 'approved',
    technicalNote: 'Bổ sung sơ đồ hệ thống điện thông minh, nguồn chờ sạc xe điện tại gara và đường cấp nước nóng năng lượng mặt trời.',
    linkedPdfIds: []
  },
  {
    id: 'item_2_4',
    stageId: 'stage_2',
    order: 4,
    name: 'Phối cảnh 3D mặt tiền & định hướng nội thất',
    unit: 'Gói',
    quantity: 1,
    estimatedCost: 25000000,
    actualCost: 24000000,
    paidAmount: 20000000,
    status: 'approved',
    technicalNote: 'Chốt vật liệu ốp mặt tiền, màu sơn ngoại thất và vị trí đèn hắt để đi sẵn dây điện ở giai đoạn phần thô.',
    linkedPdfIds: []
  },

  // ===================== GIAI ĐOẠN 3 =====================
  {
    id: 'item_3_1',
    stageId: 'stage_3',
    order: 1,
    name: 'Ép cọc bê tông cốt thép 250×250 & thử tải',
    unit: 'md',
    quantity: 280,
    estimatedCost: 112000000,
    actualCost: 124600000,
    paidAmount: 124600000,
    status: 'approved',
    technicalNote: 'Địa chất yếu hơn dự kiến nên ép sâu thêm 3m/tim cọc. Kiểm tra lực ép Pmax đạt thiết kế và nhật ký ép từng tim.',
    linkedPdfIds: []
  },
  {
    id: 'item_3_2',
    stageId: 'stage_3',
    order: 2,
    name: 'Đào đất, đổ bê tông móng, đà kiềng, bể tự hoại & hố pít thang máy',
    unit: 'Gói',
    quantity: 1,
    estimatedCost: 185000000,
    actualCost: 182000000,
    paidAmount: 182000000,
    status: 'approved',
    technicalNote: 'Chống thấm ngược kỹ hố pít thang máy (Sika + phụ gia chống thấm bê tông B8), kiểm tra độ sâu hố pít 1.4m đúng thông số hãng thang.',
    linkedPdfIds: []
  },
  {
    id: 'item_3_3',
    stageId: 'stage_3',
    order: 3,
    name: 'Bê tông cốt thép cột, dầm, sàn các tầng & mái (Mác 250-300)',
    unit: 'm²',
    quantity: 320,
    estimatedCost: 480000000,
    actualCost: 492000000,
    paidAmount: 420000000,
    status: 'in_progress',
    technicalNote: 'Nghiệm thu nối chồng thép cột/dầm, con kê bê tông bảo vệ cốt thép, độ sụt bê tông thương phẩm và bảo dưỡng ẩm tối thiểu 7 ngày.',
    linkedPdfIds: []
  },
  {
    id: 'item_3_4',
    stageId: 'stage_3',
    order: 4,
    name: 'Xây tường bao, tường ngăn phòng & tô trát trong ngoài',
    unit: 'm²',
    quantity: 760,
    estimatedCost: 228000000,
    actualCost: 225000000,
    paidAmount: 130000000,
    status: 'in_progress',
    technicalNote: 'Đóng lưới mắt cáo chống nứt tại vị trí tiếp giáp cột bê tông – tường gạch và các rãnh đục ống điện nước trước khi tô.',
    linkedPdfIds: []
  },
  {
    id: 'item_3_5',
    stageId: 'stage_3',
    order: 5,
    name: 'Chống thấm sàn WC, ban công, sân thượng, mái & vách song',
    unit: 'm²',
    quantity: 145,
    estimatedCost: 43500000,
    actualCost: 43500000,
    paidAmount: 15000000,
    status: 'not_started',
    technicalNote: 'Bo góc chân tường, quấn cổ ống xuyên sàn bằng thanh trương nở + rót vữa không co ngót Sika Grout; ngâm nước test 48h.',
    linkedPdfIds: []
  },
  {
    id: 'item_3_6',
    stageId: 'stage_3',
    order: 6,
    name: 'Đi âm hệ thống dây điện, ống nước, ống đồng máy lạnh & mạng LAN',
    unit: 'm²',
    quantity: 320,
    estimatedCost: 115000000,
    actualCost: 118500000,
    paidAmount: 45000000,
    status: 'in_progress',
    technicalNote: 'Chờ sẵn nguồn điện 3 pha lên phòng máy thang máy, chờ ống thoát nước ngưng máy lạnh có bẫy nước chống mùi, chờ cao độ ổ cắm bếp +1.15m.',
    linkedPdfIds: []
  },
  {
    id: 'item_3_7',
    stageId: 'stage_3',
    order: 7,
    name: 'Nhân công hoàn thiện (ốp lát, sơn nước, lắp thiết bị vệ sinh & điện)',
    unit: 'm²',
    quantity: 320,
    estimatedCost: 208000000,
    actualCost: 208000000,
    paidAmount: 0,
    status: 'not_started',
    technicalNote: 'Kiểm tra thước 2m độ phẳng bề mặt lát gạch, gõ kiểm tra bộp gạch (0% bộp góc), kiểm tra độ dốc thoát nước sàn WC.',
    linkedPdfIds: []
  },

  // ===================== GIAI ĐOẠN 4 =====================
  {
    id: 'item_4_1',
    stageId: 'stage_4',
    order: 1,
    name: 'Gạch ốp lát nền, tường WC & gạch trang trí mặt tiền',
    unit: 'm²',
    quantity: 420,
    estimatedCost: 147000000,
    actualCost: 147000000,
    paidAmount: 30000000,
    status: 'not_started',
    technicalNote: 'Đặt dư 5-7% dự phòng hao hụt cắt gạch và lưu kho sau này sửa chữa; kiểm tra cùng mã lô sản xuất khi giao hàng.',
    linkedPdfIds: []
  },
  {
    id: 'item_4_2',
    stageId: 'stage_4',
    order: 2,
    name: 'Đá Granite / Marble cầu thang, bậc tam cấp & mặt tiền',
    unit: 'm²',
    quantity: 68,
    estimatedCost: 95000000,
    actualCost: 95000000,
    paidAmount: 0,
    status: 'not_started',
    technicalNote: 'Chống thấm kỹ 6 mặt đá trước khi thi công; khoan rãnh chống trơn ở bậc tam cấp ngoài trời.',
    linkedPdfIds: []
  },
  {
    id: 'item_4_3',
    stageId: 'stage_4',
    order: 3,
    name: 'Cửa nhôm kính Xingfa nhập khẩu, cửa chính & cửa gỗ phòng ngủ',
    unit: 'm²',
    quantity: 72,
    estimatedCost: 165000000,
    actualCost: 165000000,
    paidAmount: 0,
    status: 'not_started',
    technicalNote: 'Đo kích thước lỗ chờ sau khi tô hoàn thiện; kiểm tra gioăng EPDM, keo silicone chống thấm ngoài trời và phụ kiện đồng bộ.',
    linkedPdfIds: []
  },
  {
    id: 'item_4_4',
    stageId: 'stage_4',
    order: 4,
    name: 'Thiết bị vệ sinh (bồn cầu, lavabo, sen cây, vách kính, máy nước nóng)',
    unit: 'Phòng',
    quantity: 5,
    estimatedCost: 85000000,
    actualCost: 85000000,
    paidAmount: 0,
    status: 'not_started',
    technicalNote: 'Kiểm tra tâm ống chờ bồn cầu (300mm từ tường hoàn thiện) trước khi đặt mua bồn cầu liền khối.',
    linkedPdfIds: []
  },
  {
    id: 'item_4_5',
    stageId: 'stage_4',
    order: 5,
    name: 'Hệ thống đèn chiếu sáng LED, công tắc, ổ cắm & tủ điện CB',
    unit: 'Gói',
    quantity: 1,
    estimatedCost: 52000000,
    actualCost: 52000000,
    paidAmount: 0,
    status: 'not_started',
    technicalNote: 'Lắp RCBO chống giật riêng cho các phòng tắm, bếp và khu vực sân thượng; thống nhất nhiệt độ màu ánh sáng 3000K/4000K.',
    linkedPdfIds: []
  },
  {
    id: 'item_4_6',
    stageId: 'stage_4',
    order: 6,
    name: 'Sơn nước nội ngoại thất, bột trét & sơn chống thấm ngoài trời',
    unit: 'Gói',
    quantity: 1,
    estimatedCost: 78000000,
    actualCost: 78000000,
    paidAmount: 0,
    status: 'not_started',
    technicalNote: 'Đo độ ẩm tường < 16% mới được trét bột và lăn sơn lót kháng kiềm; sơn 1 lớp lót + 2 lớp phủ màu.',
    linkedPdfIds: []
  },
  {
    id: 'item_4_7',
    stageId: 'stage_4',
    order: 7,
    name: 'Lan can cầu thang, ban công, khung bảo vệ & mái kính giếng trời',
    unit: 'Gói',
    quantity: 1,
    estimatedCost: 68000000,
    actualCost: 68000000,
    paidAmount: 0,
    status: 'not_started',
    technicalNote: 'Chiều cao lan can tối thiểu 1.1m đảm bảo an toàn cho trẻ em; mái kính giếng trời dùng kính cường lực dán an toàn 2 lớp.',
    linkedPdfIds: []
  },
  {
    id: 'item_4_8',
    stageId: 'stage_4',
    order: 8,
    name: 'Thang máy gia đình 450kg (4 điểm dừng) & kiểm định an toàn',
    unit: 'Bộ',
    quantity: 1,
    estimatedCost: 340000000,
    actualCost: 340000000,
    paidAmount: 102000000,
    status: 'not_started',
    technicalNote: 'Kiểm tra kích thước thông thủy hố thang, móc treo palăng đỉnh hố và nguồn điện 3 pha ổn định trước ngày tập kết thiết bị.',
    linkedPdfIds: []
  },
  {
    id: 'item_4_9',
    stageId: 'stage_4',
    order: 9,
    name: 'Trần thạch cao khung chìm chống ẩm & khe rèm âm trần',
    unit: 'm²',
    quantity: 260,
    estimatedCost: 49400000,
    actualCost: 49400000,
    paidAmount: 0,
    status: 'not_started',
    technicalNote: 'Chừa hộp rèm âm trần rộng 20-22cm (cho rèm 2 lớp) và khoét lỗ thăm trần bảo trì ống điều hòa/ống nước WC.',
    linkedPdfIds: []
  },

  // ===================== GIAI ĐOẠN 5 =====================
  {
    id: 'item_5_1',
    stageId: 'stage_5',
    order: 1,
    name: 'Hệ tủ bếp trên dưới, mặt đá thạch anh, kính ốp & phụ kiện bếp',
    unit: 'md',
    quantity: 6.5,
    estimatedCost: 95000000,
    actualCost: 95000000,
    paidAmount: 0,
    status: 'not_started',
    technicalNote: 'Thùng tủ bếp dưới dùng nhựa Picomat chống nước tuyệt đối ở khoang chậu rửa; đối chiếu kích thước khoét đá với bếp từ & chậu rửa thực tế.',
    linkedPdfIds: []
  },
  {
    id: 'item_5_2',
    stageId: 'stage_5',
    order: 2,
    name: 'Hệ tủ quần áo âm tường các phòng ngủ (MDF lõi xanh chống ẩm)',
    unit: 'm²',
    quantity: 28,
    estimatedCost: 84000000,
    actualCost: 84000000,
    paidAmount: 0,
    status: 'not_started',
    technicalNote: 'Chừa khe thoáng kỹ thuật và kiểm tra vuông góc tường trước khi lắp tủ kịch trần.',
    linkedPdfIds: []
  },
  {
    id: 'item_5_3',
    stageId: 'stage_5',
    order: 3,
    name: 'Giường ngủ, tab đầu giường, bàn trang điểm & bàn làm việc',
    unit: 'Phòng',
    quantity: 4,
    estimatedCost: 68000000,
    actualCost: 68000000,
    paidAmount: 0,
    status: 'not_started',
    technicalNote: 'Kiểm tra vị trí ổ cắm, công tắc đảo chiều đầu giường không bị thành giường hoặc tab che khuất.',
    linkedPdfIds: []
  },
  {
    id: 'item_5_4',
    stageId: 'stage_5',
    order: 4,
    name: 'Bộ bàn ghế phòng khách (Sofa, bàn trà, kệ TV) & bộ bàn ăn 6 ghế',
    unit: 'Gói',
    quantity: 1,
    estimatedCost: 72000000,
    actualCost: 72000000,
    paidAmount: 0,
    status: 'not_started',
    technicalNote: 'Kiểm tra kích thước thang bộ/thang máy để vận chuyển sofa nguyên khối lên tầng (nếu bố trí phòng sinh hoạt chung tầng trên).',
    linkedPdfIds: []
  },
  {
    id: 'item_5_5',
    stageId: 'stage_5',
    order: 5,
    name: 'Rèm cửa 2 lớp chống nắng (vải + voan) toàn bộ nhà',
    unit: 'md',
    quantity: 22,
    estimatedCost: 26400000,
    actualCost: 26400000,
    paidAmount: 0,
    status: 'not_started',
    technicalNote: 'Lắp thanh ray vào đúng khung gia cố hộp rèm thạch cao đã chừa ở GĐ 4.',
    linkedPdfIds: []
  },
  {
    id: 'item_5_6',
    stageId: 'stage_5',
    order: 6,
    name: 'Thiết bị điện tử & gia dụng (Máy lạnh, Tivi, Tủ lạnh, Máy giặt, Bếp từ)',
    unit: 'Gói',
    quantity: 1,
    estimatedCost: 135000000,
    actualCost: 135000000,
    paidAmount: 0,
    status: 'not_started',
    technicalNote: 'Hút chân không đường ống đồng máy lạnh tối thiểu 15 phút trước khi xả gas; kiểm tra dây tiếp địa cho bếp từ, máy giặt và tủ lạnh.',
    linkedPdfIds: []
  },

  // ===================== GIAI ĐOẠN 6 =====================
  {
    id: 'item_6_1',
    stageId: 'stage_6',
    order: 1,
    name: 'Đo vẽ bản vẽ hiện trạng hoàn công công trình',
    unit: 'Hồ sơ',
    quantity: 1,
    estimatedCost: 12000000,
    actualCost: 12000000,
    paidAmount: 0,
    status: 'not_started',
    technicalNote: 'Đo kiểm lại diện tích sàn thực tế, vị trí ban công, tum thang khớp với GPXD đã duyệt.',
    linkedPdfIds: []
  },
  {
    id: 'item_6_2',
    stageId: 'stage_6',
    order: 2,
    name: 'Thủ tục hồ sơ hoàn công & cập nhật tài sản gắn liền đất lên sổ hồng',
    unit: 'Hồ sơ',
    quantity: 1,
    estimatedCost: 28000000,
    actualCost: 28000000,
    paidAmount: 0,
    status: 'not_started',
    technicalNote: 'Chuẩn bị đầy đủ biên bản nghiệm thu hoàn thành công trình, hợp đồng thi công, GPXD và giấy tờ thuế trước bạ.',
    linkedPdfIds: []
  },
  {
    id: 'item_6_3',
    stageId: 'stage_6',
    order: 3,
    name: 'Vệ sinh công nghiệp tổng thể toàn bộ công trình',
    unit: 'm²',
    quantity: 320,
    estimatedCost: 9600000,
    actualCost: 9600000,
    paidAmount: 0,
    status: 'not_started',
    technicalNote: 'Không dùng hóa chất axit mạnh tẩy rửa lên đá tự nhiên, inox vòi sen và khung nhôm sơn tĩnh điện.',
    linkedPdfIds: []
  },
  {
    id: 'item_6_4',
    stageId: 'stage_6',
    order: 4,
    name: 'Nghiệm thu tổng thể, bàn giao chìa khóa & hồ sơ bảo hành',
    unit: 'Gói',
    quantity: 1,
    estimatedCost: 0,
    actualCost: 0,
    paidAmount: 0,
    status: 'not_started',
    technicalNote: 'Kiểm tra vận hành toàn bộ thiết bị điện nước, dán nhãn CB tổng, nhận bản vẽ hoàn công M&E và phiếu bảo hành.',
    linkedPdfIds: []
  }
];

// ============================================================================
// TẠO FILE PDF BẢN VẼ MẪU HỢP LỆ (KHÔNG CẦN MẠNG) ĐỂ DÙNG THỬ NGAY PDF VIEWER
// ============================================================================
window.createSampleBlueprintPdfBlob = function () {
  // Tạo 1 file PDF 1.4 chuẩn có 2 trang vẽ kỹ thuật vector sắc nét (Mặt bằng & Mặt cắt kết cấu)
  const page1Stream = [
    'q',
    // Khung tên bản vẽ A4 ngang (842 x 595 pt)
    '0.06 0.24 0.37 RG 1.8 w',
    '24 24 794 547 re S',
    '0.4 w 30 30 782 535 re S',
    // Tiêu đề đầu trang
    '0.06 0.24 0.37 rg 30 520 782 45 re f',
    '1 1 1 rg BT /F1 16 Tf 48 538 Td (BAN VE KIEN TRUC MAU - MAT BANG TANG TRET NHA PHO 5M x 20M) Tj ET',
    '0.85 0.92 0.98 rg BT /F1 10 Tf 610 538 Td (MA SO: KT-01 | TY LE: 1/100) Tj ET',

    // Vẽ khung nhà phố 5m x 20m (tỷ lệ minh họa: 640 x 180)
    '0.08 0.15 0.25 RG 2.2 w',
    '90 250 640 190 re S',
    // Tường ngăn phòng
    '1.4 w',
    '220 250 m 220 440 l S', // Sân trước / Gara
    '410 250 m 410 440 l S', // Phòng khách -> Cầu thang & Thang máy
    '510 250 m 510 440 l S', // Khu cầu thang -> Bếp ăn
    '660 250 m 660 440 l S', // Bếp -> Sân sau & WC

    // Vẽ bậc cầu thang
    '0.4 0.45 0.55 RG 0.7 w',
    '420 265 m 500 265 l S',
    '420 278 m 500 278 l S',
    '420 291 m 500 291 l S',
    '420 304 m 500 304 l S',
    '420 317 m 500 317 l S',
    '420 330 m 500 330 l S',

    // Hố thang máy (khung chữ X đỏ)
    '0.86 0.15 0.15 RG 1.2 w',
    '422 360 76 68 re S',
    '422 360 m 498 428 l S',
    '498 360 m 422 428 l S',

    // Đường kích thước trên
    '0.15 0.39 0.92 RG 0.8 w',
    '90 468 m 730 468 l S',
    '90 455 m 90 478 l S',
    '220 455 m 220 478 l S',
    '410 455 m 410 478 l S',
    '510 455 m 510 478 l S',
    '660 455 m 660 478 l S',
    '730 455 m 730 478 l S',

    // Nhãn kích thước
    '0.15 0.39 0.92 rg',
    'BT /F1 10 Tf 138 475 Td (4.0m) Tj ET',
    'BT /F1 10 Tf 300 475 Td (6.0m) Tj ET',
    'BT /F1 10 Tf 448 475 Td (3.2m) Tj ET',
    'BT /F1 10 Tf 572 475 Td (4.8m) Tj ET',
    'BT /F1 10 Tf 682 475 Td (2.0m) Tj ET',
    'BT /F1 11 Tf 365 495 Td (TONG CHIEU DAI DAT: 20.00 M) Tj ET',

    // Nhãn các phòng
    '0.08 0.15 0.25 rg',
    'BT /F1 11 Tf 112 350 Td (SAN TRUOC) Tj ET',
    'BT /F1 9 Tf 118 334 Td (GARA O TO) Tj ET',
    'BT /F1 9 Tf 116 318 Td (COS -0.150) Tj ET',

    'BT /F1 11 Tf 272 350 Td (PHONG KHACH) Tj ET',
    'BT /F1 9 Tf 285 334 Td (COS +0.000) Tj ET',

    'BT /F1 9 Tf 428 345 Td (CAU THANG) Tj ET',
    '0.86 0.15 0.15 rg BT /F1 8 Tf 428 432 Td (THANG MAY 450KG) Tj ET',

    '0.08 0.15 0.25 rg',
    'BT /F1 11 Tf 545 350 Td (BEP & PHONG AN) Tj ET',
    'BT /F1 9 Tf 560 334 Td (COS +0.000) Tj ET',

    'BT /F1 10 Tf 672 355 Td (SAN SAU) Tj ET',
    'BT /F1 9 Tf 676 338 Td (& WC 1) Tj ET',
    'BT /F1 8 Tf 672 322 Td (COS -0.050) Tj ET',

    // Khung ghi chú kỹ thuật dưới trang
    '0.98 0.96 0.90 rg 48 52 500 145 re f',
    '0.85 0.47 0.02 RG 1.0 w 48 52 500 145 re S',
    '0.70 0.33 0.04 rg BT /F1 11 Tf 62 178 Td (GHI CHU KY THUAT CHUYEN GIAI DOAN (LUU Y QUAN TRONG):) Tj ET',
    '0.20 0.25 0.32 rg',
    'BT /F1 9.5 Tf 62 156 Td (1. Cao do nen tang tret COS +0.000 cao hon mat via he 300mm.) Tj ET',
    'BT /F1 9.5 Tf 62 138 Td (2. Ho pit thang may sau 1400mm, chong tham nguoc 2 lop Sika + phu gia B8.) Tj ET',
    'BT /F1 9.5 Tf 62 120 Td (3. Cho san ong thoat phan D114 va ong thoat san D90 tai khu WC san sau.) Tj ET',
    'BT /F1 9.5 Tf 62 102 Td (4. Nguon dien 3 pha cho thang may + day tiep dia an toan di doc truc ky thuat.) Tj ET',
    'BT /F1 9.5 Tf 62 84 Td (5. Kiem tra duong cheo hinh chu nhat khung cot truoc khi do be tong da kieng.) Tj ET',
    'BT /F1 9 Tf 62 64 Td (Ghi chu: Day la ban ve PDF mau tich hop san de thu nghiem trinh xem PDF Viewer.) Tj ET',

    // Khung tên góc phải
    '0.95 0.97 0.99 rg 564 52 230 145 re f',
    '0.06 0.24 0.37 RG 1.0 w 564 52 230 145 re S',
    '564 162 m 794 162 l S',
    '564 126 m 794 126 l S',
    '564 90 m 794 90 l S',
    '0.06 0.24 0.37 rg',
    'BT /F1 10 Tf 576 175 Td (CONG TRINH: NHA PHO 5x20M) Tj ET',
    'BT /F1 9 Tf 576 142 Td (HANG MUC: HO SO KIEN TRUC) Tj ET',
    'BT /F1 9 Tf 576 105 Td (BAN VE: MAT BANG TANG TRET) Tj ET',
    'BT /F1 9 Tf 576 68 Td (TRANG: 1 / 2  |  REV: 01) Tj ET',
    'Q'
  ].join('\n');

  const page2Stream = [
    'q',
    '0.06 0.24 0.37 RG 1.8 w 24 24 794 547 re S',
    '0.4 w 30 30 782 535 re S',
    '0.06 0.24 0.37 rg 30 520 782 45 re f',
    '1 1 1 rg BT /F1 16 Tf 48 538 Td (CHI TIET KET CAU & CAO DO TANG - MAT CAT DOC MINH HOA) Tj ET',
    '0.85 0.92 0.98 rg BT /F1 10 Tf 610 538 Td (MA SO: KC-02 | TRANG 2/2) Tj ET',

    // Mặt cắt cao độ 4 sàn
    '0.10 0.18 0.28 RG 1.8 w',
    '120 130 m 720 130 l S', // Móng / Nền trệt
    '120 225 m 720 225 l S', // Sàn lầu 1
    '120 315 m 720 315 l S', // Sàn lầu 2
    '120 405 m 720 405 l S', // Sàn sân thượng
    '330 475 m 540 475 l S', // Mái tum thang

    // Cột đứng
    '2.2 w',
    '140 90 m 140 405 l S',
    '330 90 m 330 475 l S',
    '540 90 m 540 475 l S',
    '700 90 m 700 405 l S',

    // Đài móng
    '0.70 0.76 0.82 rg',
    '122 80 36 28 re f',
    '312 80 36 28 re f',
    '522 80 36 28 re f',
    '682 80 36 28 re f',

    // Nhãn cao độ
    '0.06 0.24 0.37 rg',
    'BT /F1 10 Tf 45 128 Td (+0.000) Tj ET',
    'BT /F1 10 Tf 45 223 Td (+3.800) Tj ET',
    'BT /F1 10 Tf 45 313 Td (+7.200) Tj ET',
    'BT /F1 10 Tf 45 403 Td (+10.600) Tj ET',
    'BT /F1 10 Tf 255 473 Td (+13.800) Tj ET',

    'BT /F1 11 Tf 365 170 Td (TANG TRET - CAO 3.8M) Tj ET',
    'BT /F1 11 Tf 372 265 Td (LAU 1 - CAO 3.4M) Tj ET',
    'BT /F1 11 Tf 372 355 Td (LAU 2 - CAO 3.4M) Tj ET',
    'BT /F1 10 Tf 368 435 Td (TUM THANG & MAI) Tj ET',
    'BT /F1 9.5 Tf 125 60 Td (HE MONG EP COC BTCT 250x250 - LUC EP PMAX = 70 TAN - BE TONG MAC 300) Tj ET',
    'Q'
  ].join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 5 0 R >> >> /Contents 7 0 R >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${page1Stream.length} >>\nstream\n${page1Stream}\nendstream\nendobj\n`,
    `7 0 obj\n<< /Length ${page2Stream.length} >>\nstream\n${page2Stream}\nendstream\nendobj\n`
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
};

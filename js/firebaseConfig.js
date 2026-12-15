// ============================================================================
// CẤU HÌNH GOOGLE FIREBASE (FIRESTORE - GÓI SPARK MIỄN PHÍ)
// VÀ MÃ DỰ ÁN / MẬT KHẨU BẢO VỆ TRÊN GITHUB PAGES
// ============================================================================

window.APP_CONFIG = {
  // --------------------------------------------------------------------------
  // 1. MÃ DỰ ÁN & MẬT KHẨU TRUY CẬP (BẠN TỰ ĐỔI THEO Ý MUỐN)
  //    Chỉ người nhập đúng cả "Mã dự án" và "Mật khẩu" mới xem và nhập liệu được.
  // --------------------------------------------------------------------------
  accessList: [
    {
      projectCode: 'NHAPHO-2026',
      password: '123456',
      label: 'Nhà phố 1 trệt 2 lầu & sân thượng (5m × 20m)'
    }
    // Bạn có thể thêm dự án thứ 2 tại đây nếu cần:
    // {
    //   projectCode: 'CONGTRINH-02',
    //   password: 'matkhau_khac',
    //   label: 'Nhà phố Quận 2'
    // }
  ],

  // Đổi thành false trước khi chia sẻ link GitHub Pages công khai để ẩn gợi ý mật khẩu mặc định
  showDefaultHintOnLogin: true,

  // --------------------------------------------------------------------------
  // 2. CẤU HÌNH GOOGLE FIREBASE (CHỈ DÙNG CLOUD FIRESTORE - KHÔNG CẦN STORAGE)
  // --------------------------------------------------------------------------
  enableFirebase: true,

  firebaseConfig: {
    apiKey: 'AIzaSyBRnkJK2rFAz2p58_NhEsEYuCFT2034Vo8',
    authDomain: 'quanlyxaydungnhapho.firebaseapp.com',
    projectId: 'quanlyxaydungnhapho',
    storageBucket: 'quanlyxaydungnhapho.firebasestorage.app',
    messagingSenderId: '784628942741',
    appId: '1:784628942741:web:2d67a96c3e5d27ec6cd89c'
  },

  // --------------------------------------------------------------------------
  // 3. CẤU HÌNH TỰ ĐỘNG NÉN ẢNH NGHIỆM THU (LƯU MỖI ẢNH 1 DOCUMENT RIÊNG TRONG FIRESTORE)
  //    Chiều rộng tối đa 1600px, chất lượng JPEG 0.80 (soi rõ cốt thép/kỹ thuật, luôn < 1MB/doc)
  // --------------------------------------------------------------------------
  imageCompression: {
    maxWidth: 1600,
    quality: 0.80,
    maxBytes: 680 * 1024 // ~680 KB nhị phân (~907 KB Base64) -> an toàn tuyệt đối dưới giới hạn 1MB/document của Firestore
  }
};

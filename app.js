// =====================================================================
// SUNG AZ JASTIP & LOGISTICS - MAIN JAVASCRIPT APP.JS
// =====================================================================

const POTONGAN_BATAL_RATE = 0.02;
const QRIS_WAJIB_INFO = {
    merchant: 'SUNG AZ',
    imageUrl: 'assets/qris-sung-az.jpg',
    fallbackUrl: 'https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=SUNG-AZ-QRIS'
};

let selectedProduct = null;
let qrisProofDataUrl = '';
let bankProofDataUrl = '';

let activePelunasanOrderId = null;
let pelunasanQrisProofDataUrl = '';
let pelunasanProofDataUrl = '';

document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('katalog-grid')) {
        renderKatalog('Semua');
        renderUserOrders();
        loadProfileToForm();
        renderAdminChatLog();
    }
    if (document.getElementById('owner-orders-table')) {
        renderOwnerDashboard();
    }
    if (document.getElementById('owner-questions-list')) {
        renderOwnerQuestions();
    }
});

function formatRupiah(angka) {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0
    }).format(angka);
}

function getCurrentCustomerInfo() {
    const activeCust = JSON.parse(localStorage.getItem('sung_az_active_customer') || 'null') || {};
    const profNama = document.getElementById('prof-nama')?.value?.trim();
    const nama = profNama || activeCust.nama || 'Pelanggan';
    const email = (activeCust.email || '').trim().toLowerCase();
    const wa = activeCust.wa || '';
    const alamat = document.getElementById('prof-alamat')?.value?.trim() || activeCust.alamat || 'Alamat tujuan pelanggan';
    return { nama, email, wa, alamat };
}

function isMessageForCurrentCustomer(msg, currentCust) {
    if (!currentCust) return true;
    const msgTargetEmail = (msg.targetCustomerEmail || '').trim().toLowerCase();
    const msgTargetName = (msg.targetCustomerName || '').trim().toLowerCase();
    const msgSender = (msg.sender || '').trim().toLowerCase();
    const curName = (currentCust.nama || '').trim().toLowerCase();
    const curEmail = (currentCust.email || '').trim().toLowerCase();

    if (msgTargetEmail && curEmail) {
        return msgTargetEmail === curEmail;
    }
    if (msgTargetName && curName) {
        return msgTargetName === curName;
    }
    if (msgSender && curName && msgSender !== 'admin / sistem sung az') {
        return msgSender === curName;
    }
    return true;
}

function applyQrisImageSource(imgElement) {
    if (!imgElement) return;
    imgElement.onerror = function () {
        this.onerror = null;
        this.src = QRIS_WAJIB_INFO.fallbackUrl;
    };
    imgElement.src = `${QRIS_WAJIB_INFO.imageUrl}?v=${Date.now()}`;
}

function notifyAdminForDpSettlement(order, customPrefix = '') {
    if (!order || order.statusPesanan === 'Dibatalkan' || (order.sisaPembayaran || 0) <= 0) return;

    const currentCust = getCurrentCustomerInfo();
    const targetName = order.customerName || currentCust.nama || 'Pelanggan';
    const targetEmail = (order.customerEmail || currentCust.email || '').trim().toLowerCase();

    const messages = JSON.parse(localStorage.getItem('sung_az_admin_messages')) || [];
    const notifTag = `[NOTIF-PELUNASAN:${order.id}]`;

    const existingIndex = messages.findIndex(
        m => typeof m.question === 'string' && m.question.includes(notifTag)
    );
    if (existingIndex !== -1) {
        messages.splice(existingIndex, 1);
    }

    const prefixText = customPrefix ? `${customPrefix} ` : '';
    const waktuSekarang = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    const pesanAdminKePelanggan = `${notifTag} ${prefixText}Halo ${targetName}, pesanan ${order.id} (${order.produkNama}) baru membayar DP 50% (${formatRupiah(order.nominalBayarSekarang ?? 0)}) dan berstatus "Menunggu Pelunasan". Silakan lunasi sisa tagihan sebesar ${formatRupiah(order.sisaPembayaran)} dari total ${formatRupiah(order.total)} agar pesanan dapat diteruskan ke pengiriman.`;

    messages.unshift({
        id: 'MSG-PELUNASAN-' + order.id + '-' + Date.now(),
        sender: 'Admin / Sistem SUNG AZ',
        targetCustomerName: targetName,
        targetCustomerEmail: targetEmail,
        question: pesanAdminKePelanggan,
        reply: `Permintaan pelunasan untuk ${targetName}: sisa DP 50% sebesar ${formatRupiah(order.sisaPembayaran)} dapat dibayarkan melalui tombol "Lunasi Sisa DP 50% Sekarang" di tab Riwayat Pesanan.`,
        repliedAt: waktuSekarang,
        time: waktuSekarang
    });

    localStorage.setItem('sung_az_admin_messages', JSON.stringify(messages));
    renderAdminChatLog();
    renderOwnerQuestions();
}

// =====================================================================
// 1. MANAJEMEN KATALOG & TAMPILAN PEMBELI (INDEX.HTML)
// =====================================================================

function showUserTab(tabName) {
    document.getElementById('tab-user-katalog').classList.add('hidden');
    document.getElementById('tab-user-riwayat').classList.add('hidden');
    document.getElementById('tab-user-profil').classList.add('hidden');

    const buttons = document.querySelectorAll('.user-tab-btn');
    buttons.forEach(btn => {
        btn.classList.remove('bg-sungOrange', 'text-white');
        btn.classList.add('bg-white', 'border', 'text-slate-700');
    });

    if (tabName === 'katalog') {
        document.getElementById('tab-user-katalog').classList.remove('hidden');
        if (typeof event !== 'undefined' && event && event.currentTarget) {
            event.currentTarget.classList.add('bg-sungOrange', 'text-white');
            event.currentTarget.classList.remove('bg-white', 'border', 'text-slate-700');
        }
    } else if (tabName === 'riwayat') {
        document.getElementById('tab-user-riwayat').classList.remove('hidden');
        if (typeof event !== 'undefined' && event && event.currentTarget) {
            event.currentTarget.classList.add('bg-sungOrange', 'text-white');
            event.currentTarget.classList.remove('bg-white', 'border', 'text-slate-700');
        }
        renderUserOrders();
    } else if (tabName === 'profil') {
        document.getElementById('tab-user-profil').classList.remove('hidden');
        if (typeof event !== 'undefined' && event && event.currentTarget) {
            event.currentTarget.classList.add('bg-sungOrange', 'text-white');
            event.currentTarget.classList.remove('bg-white', 'border', 'text-slate-700');
        }
        loadProfileToForm();
    }
}

function renderKatalog(kategoriFilter) {
    const db = getDB();
    const grid = document.getElementById('katalog-grid');
    if (!grid) return;

    let produkList = db.produk;
    if (kategoriFilter && kategoriFilter !== 'Semua') {
        produkList = db.produk.filter(p => p.kategori === kategoriFilter);
    }

    grid.innerHTML = produkList.map(item => {
        const estimasiTotal = item.harga_asli + item.biaya_jastip;
        const minimalDp = Math.ceil(estimasiTotal * 0.5);
        return `
        <div class="bg-white rounded-2xl shadow-md overflow-hidden border border-slate-100 flex flex-col justify-between hover:shadow-lg transition">
            <div>
                <img src="${item.gambar_url || 'https://images.unsplash.com/photo-1526738549149-8e07eca6c147?w=500'}" alt="${item.nama_produk}" class="w-full h-48 object-cover">
                <div class="p-4 space-y-2">
                    <span class="text-[10px] font-bold uppercase px-2.5 py-1 bg-teal-50 text-sungTeal rounded-full">${item.kategori}</span>
                    <h3 class="font-bold text-sungDark text-base">${item.nama_produk}</h3>
                    <p class="text-xs text-slate-500 line-clamp-2">${item.deskripsi || 'Jastip aman dan terpercaya bersama SUNG AZ.'}</p>
                </div>
            </div>
            <div class="p-4 border-t bg-slate-50 flex items-center justify-between">
                <div>
                    <p class="text-[11px] text-slate-500">Min. DP 50%: <strong class="text-sungTeal">${formatRupiah(minimalDp)}</strong></p>
                    <p class="text-sm font-extrabold text-sungDark">Total: ${formatRupiah(estimasiTotal)}</p>
                </div>
                <button onclick="openCheckout(${item.id})" class="bg-sungOrange hover:opacity-90 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow transition">
                    Titip Beli
                </button>
            </div>
        </div>
        `;
    }).join('');
}

function filterKategori(kategori) {
    const buttons = document.querySelectorAll('.kat-btn');
    buttons.forEach(btn => {
        btn.classList.remove('bg-sungDark', 'text-white');
        btn.classList.add('bg-white', 'border');
    });
    if (typeof event !== 'undefined' && event && event.currentTarget) {
        event.currentTarget.classList.add('bg-sungDark', 'text-white');
        event.currentTarget.classList.remove('bg-white', 'border');
    }

    renderKatalog(kategori);
}

// =====================================================================
// 2. MODAL CHECKOUT, DP 50%, KURIR J&T, BUKTI QRIS & BUKTI TRANSFER
// =====================================================================

function openCheckout(productId) {
    const db = getDB();
    selectedProduct = db.produk.find(p => p.id === productId);
    if (!selectedProduct) return;

    const qrisImg = document.getElementById('qris-img');
    applyQrisImageSource(qrisImg);

    resetQrisProofUI();
    resetBankProofUI();

    document.getElementById('checkout-item-info').innerHTML = `
        <p class="font-bold text-sungDark">${selectedProduct.nama_produk}</p>
        <p class="text-xs text-slate-500">Kategori: <span class="font-semibold text-sungOrange">${selectedProduct.kategori}</span></p>
        <p class="text-xs font-semibold mt-1">Harga Asli: ${formatRupiah(selectedProduct.harga_asli)} | Jastip Fee: ${formatRupiah(selectedProduct.biaya_jastip)}</p>
    `;

    const kurirSection = document.getElementById('kurir-section');
    if (selectedProduct.kategori === 'Tiket Konser') {
        if (kurirSection) kurirSection.classList.add('hidden');
    } else {
        if (kurirSection) kurirSection.classList.remove('hidden');
    }

    const dpSchemeSelect = document.getElementById('checkout-dp-scheme');
    if (dpSchemeSelect) dpSchemeSelect.value = '50';

    const paymentSelect = document.getElementById('checkout-payment');
    if (paymentSelect) paymentSelect.value = 'QRIS';

    recalculateCheckout();
    togglePaymentDetails();
    document.getElementById('checkout-modal').classList.remove('hidden');
}

function closeCheckout() {
    document.getElementById('checkout-modal').classList.add('hidden');
    selectedProduct = null;
    qrisProofDataUrl = '';
    bankProofDataUrl = '';
}

function recalculateCheckout() {
    if (!selectedProduct) return;

    const hargaBarang = selectedProduct.harga_asli || selectedProduct.hargaAsli || 0;
    const jastipFee = selectedProduct.biaya_jastip || selectedProduct.jastipFee || 0;

    let ongkir = 0;
    const kurirSection = document.getElementById('kurir-section');

    if (selectedProduct.kategori !== 'Tiket Konser' && kurirSection && !kurirSection.classList.contains('hidden')) {
        const courierSelect = document.getElementById('checkout-courier');
        if (courierSelect && courierSelect.options.length > 0) {
            const selectedOption = courierSelect.options[courierSelect.selectedIndex];
            ongkir = parseInt(selectedOption.getAttribute('data-ongkir')) || 0;
        }
    }

    const totalBayar = hargaBarang + jastipFee + ongkir;
    const dpSchemeSelect = document.getElementById('checkout-dp-scheme');
    const persenBayar = dpSchemeSelect ? parseInt(dpSchemeSelect.value) : 50;

    // Minimal DP 50%
    const nominalBayarSekarang = persenBayar === 100 ? totalBayar : Math.ceil(totalBayar * 0.5);
    const sisaPembayaran = Math.max(0, totalBayar - nominalBayarSekarang);

    document.getElementById('calc-harga').innerText = formatRupiah(hargaBarang);
    document.getElementById('calc-fee').innerText = formatRupiah(jastipFee);

    const ongkirElement = document.getElementById('calc-ongkir');
    if (selectedProduct.kategori === 'Tiket Konser') {
        ongkirElement.innerText = 'Rp 0 (E-Ticket / Tanpa Kurir)';
    } else {
        ongkirElement.innerText = formatRupiah(ongkir);
    }

    document.getElementById('calc-total').innerText = formatRupiah(totalBayar);
    document.getElementById('calc-bayar-sekarang').innerText = formatRupiah(nominalBayarSekarang);
    document.getElementById('calc-sisa').innerText = formatRupiah(sisaPembayaran);
}

function resetQrisProofUI() {
    qrisProofDataUrl = '';
    const fileInput = document.getElementById('bukti-qris-file');
    const statusText = document.getElementById('qris-proof-status');
    const preview = document.getElementById('qris-proof-preview');

    if (fileInput) fileInput.value = '';
    if (statusText) {
        statusText.innerText = 'Status Bukti QRIS: Belum diunggah (wajib kirim bukti QRIS baru pesanan diterima)';
        statusText.className = 'text-xs font-bold text-amber-600';
    }
    if (preview) {
        preview.classList.add('hidden');
        preview.src = '';
    }
    updateSubmitButtonState();
}

function handleQrisProofUpload(event) {
    const file = event.target.files?.[0];
    const statusText = document.getElementById('qris-proof-status');
    const preview = document.getElementById('qris-proof-preview');

    if (!file) {
        resetQrisProofUI();
        return;
    }

    if (file.size > 1.5 * 1024 * 1024) {
        alert('Ukuran bukti pembayaran QRIS maksimal 1,5 MB.');
        resetQrisProofUI();
        return;
    }

    const reader = new FileReader();
    reader.onload = function(e) {
        qrisProofDataUrl = e.target.result;
        if (preview) {
            preview.src = qrisProofDataUrl;
            preview.classList.remove('hidden');
        }
        if (statusText) {
            statusText.innerText = 'Status Bukti QRIS: Bukti pembayaran QRIS siap dikirim ✓';
            statusText.className = 'text-xs font-bold text-emerald-600';
        }
        updateSubmitButtonState();
    };
    reader.readAsDataURL(file);
}

function resetBankProofUI() {
    bankProofDataUrl = '';
    const fileInput = document.getElementById('bukti-transfer-file');
    const statusText = document.getElementById('bank-proof-status');
    const preview = document.getElementById('bank-proof-preview');

    if (fileInput) fileInput.value = '';
    if (statusText) {
        statusText.innerText = 'Status Bukti: Belum diunggah (wajib kirim bukti untuk diterima)';
        statusText.className = 'text-xs font-bold text-amber-600';
    }
    if (preview) {
        preview.classList.add('hidden');
        preview.src = '';
    }
    updateSubmitButtonState();
}

function handleBankProofUpload(event) {
    const file = event.target.files?.[0];
    const statusText = document.getElementById('bank-proof-status');
    const preview = document.getElementById('bank-proof-preview');

    if (!file) {
        resetBankProofUI();
        return;
    }

    if (file.size > 1.5 * 1024 * 1024) {
        alert('Ukuran bukti pembayaran maksimal 1,5 MB.');
        resetBankProofUI();
        return;
    }

    const reader = new FileReader();
    reader.onload = function(e) {
        bankProofDataUrl = e.target.result;
        if (preview) {
            preview.src = bankProofDataUrl;
            preview.classList.remove('hidden');
        }
        if (statusText) {
            statusText.innerText = 'Status Bukti: Bukti pembayaran siap dikirim ✓';
            statusText.className = 'text-xs font-bold text-emerald-600';
        }
        updateSubmitButtonState();
    };
    reader.readAsDataURL(file);
}

function updateSubmitButtonState() {
    const metode = document.getElementById('checkout-payment')?.value;
    const btnSubmit = document.getElementById('btn-submit-order');
    if (!btnSubmit) return;

    const lockedByQris = metode === 'QRIS' && !qrisProofDataUrl;
    const lockedByBank = metode === 'Transfer Bank' && !bankProofDataUrl;

    if (lockedByQris || lockedByBank) {
        btnSubmit.disabled = true;
        btnSubmit.classList.add('opacity-50', 'cursor-not-allowed');
    } else {
        btnSubmit.disabled = false;
        btnSubmit.classList.remove('opacity-50', 'cursor-not-allowed');
    }
}

function togglePaymentDetails() {
    const metode = document.getElementById('checkout-payment').value;
    const qrisDiv = document.getElementById('pay-detail-qris');
    const bankDiv = document.getElementById('pay-detail-bank');

    if (qrisDiv) qrisDiv.classList.add('hidden');
    if (bankDiv) bankDiv.classList.add('hidden');

    if (metode === 'QRIS' && qrisDiv) {
        qrisDiv.classList.remove('hidden');
        applyQrisImageSource(document.getElementById('qris-img'));
    } else if (metode === 'Transfer Bank' && bankDiv) {
        bankDiv.classList.remove('hidden');
    }

    updateSubmitButtonState();
}

function submitOrder() {
    if (!selectedProduct) return;

    const metodeElem = document.getElementById('checkout-payment');
    const metode = metodeElem ? metodeElem.value : 'QRIS';

    if (metode === 'QRIS' && !qrisProofDataUrl) {
        alert(`Silakan scan QRIS wajib (${QRIS_WAJIB_INFO.merchant}) dan kirim bukti pembayaran QRIS terlebih dahulu baru pesanan diterima.`);
        return;
    }

    if (metode === 'Transfer Bank' && !bankProofDataUrl) {
        alert('Silakan kirim / upload bukti pembayaran transfer bank terlebih dahulu agar pesanan otomatis diterima.');
        return;
    }

    const db = getDB();
    const customerInfo = getCurrentCustomerInfo();
    const alamat = customerInfo.alamat;
    const kurirSection = document.getElementById('kurir-section');

    let layananKirim = 'E-Ticket / Tanpa Pengiriman';
    let ongkir = 0;

    if (selectedProduct.kategori !== 'Tiket Konser' && kurirSection && !kurirSection.classList.contains('hidden')) {
        const courierSelect = document.getElementById('checkout-courier');
        if (courierSelect && courierSelect.options.length > 0) {
            layananKirim = courierSelect.value;
            ongkir = parseInt(courierSelect.options[courierSelect.selectedIndex].getAttribute('data-ongkir')) || 0;
        }
    }

    const hargaBarang = selectedProduct.harga_asli || selectedProduct.hargaAsli || 0;
    const jastipFee = selectedProduct.biaya_jastip || selectedProduct.jastipFee || 0;
    const totalBayar = hargaBarang + jastipFee + ongkir;

    const dpSchemeSelect = document.getElementById('checkout-dp-scheme');
    const persenBayar = dpSchemeSelect ? parseInt(dpSchemeSelect.value) : 50;
    const nominalBayarSekarang = persenBayar === 100 ? totalBayar : Math.ceil(totalBayar * 0.5);
    const sisaPembayaran = Math.max(0, totalBayar - nominalBayarSekarang);

    const newOrderId = 'SAZ-' + Math.floor(100000 + Math.random() * 900000);

    const statusBayarOtomatis = metode === 'QRIS'
        ? (sisaPembayaran > 0 ? 'DP 50% (Bukti QRIS Terkirim)' : 'Lunas (Bukti QRIS Terkirim)')
        : (sisaPembayaran > 0 ? 'DP 50% (Bukti Terkirim)' : 'Lunas (Bukti Terkirim)');

    // Jika pembayaran baru DP 50% (ada sisaPembayaran > 0), status menjadi Menunggu Pelunasan
    const statusPesananOtomatis = sisaPembayaran > 0 ? 'Menunggu Pelunasan' : 'Diproses';

    const newOrder = {
        id: newOrderId,
        customerName: customerInfo.nama,
        customerEmail: customerInfo.email,
        produkNama: selectedProduct.nama_produk || selectedProduct.nama,
        hargaAsli: hargaBarang,
        jastipFee: jastipFee,
        ongkir: ongkir,
        total: totalBayar,
        nominalBayarSekarang: nominalBayarSekarang,
        sisaPembayaran: sisaPembayaran,
        skemaPembayaran: persenBayar === 100 ? 'Lunas 100%' : 'DP 50%',
        permintaanPelunasanAktif: sisaPembayaran > 0,
        pesanPelunasan: sisaPembayaran > 0
            ? `Permintaan pelunasan sisa DP 50% sebesar ${formatRupiah(sisaPembayaran)} dikirim ke ${customerInfo.nama}. Setelah bukti pembayaran dikirim, pesanan otomatis ke pengiriman.`
            : '',
        alasanBatal: '',
        potonganBatal: 0,
        estimasiRefund: 0,
        kurirPengiriman: layananKirim,
        noResi: '',
        metodeBayar: metode,
        qrisTujuan: metode === 'QRIS' ? QRIS_WAJIB_INFO.merchant : '',
        buktiQris: metode === 'QRIS' ? qrisProofDataUrl : '',
        buktiTransfer: metode === 'Transfer Bank' ? bankProofDataUrl : '',
        statusBayar: statusBayarOtomatis,
        statusPesanan: statusPesananOtomatis,
        alamat: alamat
    };

    db.pesanan.unshift(newOrder);
    saveDB(db);
    closeCheckout();

    if (sisaPembayaran > 0) {
        notifyAdminForDpSettlement(newOrder, 'Permintaan pelunasan DP 50% dikirim.');
        alert(`Pesanan ${newOrderId} dibuat dengan DP 50% (Status: Menunggu Pelunasan). Admin telah mengirim chat permintaan pelunasan sisa ${formatRupiah(sisaPembayaran)} kepada ${customerInfo.nama}.`);
    } else if (metode === 'QRIS') {
        alert(`Bukti pembayaran QRIS (${QRIS_WAJIB_INFO.merchant}) terkirim! Pesanan ${newOrderId} lunas dan diproses (Status: ${statusPesananOtomatis}).`);
    } else {
        alert(`Bukti transfer terkirim! Pesanan ${newOrderId} lunas dan masuk ke proses pesanan (Status: ${statusPesananOtomatis}).`);
    }

    showUserTab('riwayat');
    renderUserOrders();
}

// =====================================================================
// 2B. PERMINTAAN OTOMATIS & PELUNASAN SISA DP 50% KE PENGIRIMAN
// =====================================================================

function triggerAutoSettlementRequest(order) {
    if (!order || order.statusPesanan === 'Dibatalkan' || (order.sisaPembayaran || 0) <= 0) return;
    const targetName = order.customerName || 'Pelanggan';
    order.permintaanPelunasanAktif = true;
    order.pesanPelunasan = `Permintaan pelunasan sisa DP 50% sebesar ${formatRupiah(order.sisaPembayaran)} dikirim ke ${targetName} sebelum barang dikirim. Setelah bukti pembayaran dikirim, pesanan otomatis ke pengiriman.`;
    notifyAdminForDpSettlement(order);
}

function advanceOrderToShippingAfterSettlement(order, metode) {
    order.nominalBayarSekarang = (order.nominalBayarSekarang ?? 0) + (order.sisaPembayaran || 0);
    order.sisaPembayaran = 0;
    order.skemaPembayaran = 'Lunas 100%';
    order.permintaanPelunasanAktif = false;
    order.pesanPelunasan = '';
    order.metodePelunasan = metode;
    order.statusBayar = metode === 'QRIS' ? 'Lunas (Bukti QRIS Terkirim)' : 'Lunas (Bukti Pelunasan Terkirim)';

    // Otomatis masuk ke tahap pengiriman begitu pembayaran pelunasan dikirim
    if (order.statusPesanan !== 'Selesai') {
        order.statusPesanan = 'Sedang Diantar';
    }
    if (!order.noResi) {
        order.noResi = 'JT' + Math.floor(1000000000 + Math.random() * 9000000000);
    }
}

function openPelunasanModal(orderId) {
    const db = getDB();
    const order = db.pesanan.find(p => p.id === orderId);
    if (!order || order.statusPesanan === 'Dibatalkan' || (order.sisaPembayaran || 0) <= 0) return;

    activePelunasanOrderId = orderId;
    pelunasanQrisProofDataUrl = '';
    pelunasanProofDataUrl = '';

    const pelunasanQrisImg = document.querySelector('#pelunasan-detail-qris img');
    applyQrisImageSource(pelunasanQrisImg);

    document.getElementById('pelunasan-order-info').innerHTML = `
        <p class="font-bold text-sungDark">ID Pesanan: ${order.id} — ${order.produkNama}</p>
        <p class="text-slate-600">Pelanggan: <strong>${order.customerName || getCurrentCustomerInfo().nama}</strong> • Skema Awal: <strong>${order.skemaPembayaran || 'DP 50%'}</strong></p>
        <p class="text-slate-600">Total: <strong>${formatRupiah(order.total)}</strong> | Sudah Dibayar: <strong>${formatRupiah(order.nominalBayarSekarang ?? 0)}</strong></p>
        <p class="text-sm font-extrabold text-amber-800 pt-1">Sisa Pelunasan DP 50%: ${formatRupiah(order.sisaPembayaran)}</p>
        <p class="text-[11px] text-sungTeal font-semibold pt-0.5">Setelah bukti pembayaran dikirim, pesanan otomatis diteruskan ke pengiriman.</p>
    `;

    const methodSelect = document.getElementById('pelunasan-payment-method');
    if (methodSelect) methodSelect.value = 'QRIS';

    const qrisFileInput = document.getElementById('pelunasan-qris-bukti-file');
    const qrisProofStatus = document.getElementById('pelunasan-qris-proof-status');
    const qrisProofPreview = document.getElementById('pelunasan-qris-proof-preview');
    if (qrisFileInput) qrisFileInput.value = '';
    if (qrisProofStatus) {
        qrisProofStatus.innerText = 'Status Bukti QRIS: Belum diunggah (wajib kirim bukti QRIS)';
        qrisProofStatus.className = 'text-xs font-bold text-amber-600';
    }
    if (qrisProofPreview) {
        qrisProofPreview.classList.add('hidden');
        qrisProofPreview.src = '';
    }

    const fileInput = document.getElementById('pelunasan-bukti-file');
    const proofStatus = document.getElementById('pelunasan-proof-status');
    const proofPreview = document.getElementById('pelunasan-proof-preview');
    if (fileInput) fileInput.value = '';
    if (proofStatus) {
        proofStatus.innerText = 'Status Bukti: Belum diunggah';
        proofStatus.className = 'text-xs font-bold text-amber-600';
    }
    if (proofPreview) {
        proofPreview.classList.add('hidden');
        proofPreview.src = '';
    }

    togglePelunasanPaymentDetails();
    document.getElementById('pelunasan-modal').classList.remove('hidden');
}

function closePelunasanModal() {
    document.getElementById('pelunasan-modal').classList.add('hidden');
    activePelunasanOrderId = null;
    pelunasanQrisProofDataUrl = '';
    pelunasanProofDataUrl = '';
}

function handlePelunasanQrisProofUpload(event) {
    const file = event.target.files?.[0];
    const proofStatus = document.getElementById('pelunasan-qris-proof-status');
    const proofPreview = document.getElementById('pelunasan-qris-proof-preview');

    if (!file) {
        pelunasanQrisProofDataUrl = '';
        if (proofPreview) {
            proofPreview.classList.add('hidden');
            proofPreview.src = '';
        }
        if (proofStatus) {
            proofStatus.innerText = 'Status Bukti QRIS: Belum diunggah (wajib kirim bukti QRIS)';
            proofStatus.className = 'text-xs font-bold text-amber-600';
        }
        updatePelunasanButtonState();
        return;
    }

    if (file.size > 1.5 * 1024 * 1024) {
        alert('Ukuran bukti pelunasan QRIS maksimal 1,5 MB.');
        event.target.value = '';
        pelunasanQrisProofDataUrl = '';
        updatePelunasanButtonState();
        return;
    }

    const reader = new FileReader();
    reader.onload = function(e) {
        pelunasanQrisProofDataUrl = e.target.result;
        if (proofPreview) {
            proofPreview.src = pelunasanQrisProofDataUrl;
            proofPreview.classList.remove('hidden');
        }
        if (proofStatus) {
            proofStatus.innerText = 'Status Bukti QRIS: Bukti pelunasan QRIS siap dikirim ✓';
            proofStatus.className = 'text-xs font-bold text-emerald-600';
        }
        updatePelunasanButtonState();
    };
    reader.readAsDataURL(file);
}

function handlePelunasanProofUpload(event) {
    const file = event.target.files?.[0];
    const proofStatus = document.getElementById('pelunasan-proof-status');
    const proofPreview = document.getElementById('pelunasan-proof-preview');

    if (!file) {
        pelunasanProofDataUrl = '';
        updatePelunasanButtonState();
        return;
    }

    if (file.size > 1.5 * 1024 * 1024) {
        alert('Ukuran bukti pelunasan maksimal 1,5 MB.');
        event.target.value = '';
        pelunasanProofDataUrl = '';
        updatePelunasanButtonState();
        return;
    }

    const reader = new FileReader();
    reader.onload = function(e) {
        pelunasanProofDataUrl = e.target.result;
        if (proofPreview) {
            proofPreview.src = pelunasanProofDataUrl;
            proofPreview.classList.remove('hidden');
        }
        if (proofStatus) {
            proofStatus.innerText = 'Status Bukti: Bukti pelunasan siap dikirim ✓';
            proofStatus.className = 'text-xs font-bold text-emerald-600';
        }
        updatePelunasanButtonState();
    };
    reader.readAsDataURL(file);
}

function updatePelunasanButtonState() {
    const metode = document.getElementById('pelunasan-payment-method')?.value;
    const btn = document.getElementById('btn-submit-pelunasan');
    if (!btn) return;

    const locked = (metode === 'QRIS' && !pelunasanQrisProofDataUrl) || (metode === 'Transfer Bank' && !pelunasanProofDataUrl);
    if (locked) {
        btn.disabled = true;
        btn.classList.add('opacity-50', 'cursor-not-allowed');
    } else {
        btn.disabled = false;
        btn.classList.remove('opacity-50', 'cursor-not-allowed');
    }
}

function togglePelunasanPaymentDetails() {
    const metode = document.getElementById('pelunasan-payment-method')?.value;
    const qrisDiv = document.getElementById('pelunasan-detail-qris');
    const bankDiv = document.getElementById('pelunasan-detail-bank');

    if (qrisDiv) {
        qrisDiv.classList.toggle('hidden', metode !== 'QRIS');
        if (metode === 'QRIS') {
            applyQrisImageSource(qrisDiv.querySelector('img'));
        }
    }
    if (bankDiv) bankDiv.classList.toggle('hidden', metode !== 'Transfer Bank');
    updatePelunasanButtonState();
}

function submitPelunasanSisa() {
    if (!activePelunasanOrderId) return;

    const metode = document.getElementById('pelunasan-payment-method')?.value || 'QRIS';
    if (metode === 'QRIS' && !pelunasanQrisProofDataUrl) {
        alert(`Silakan scan QRIS wajib (${QRIS_WAJIB_INFO.merchant}) dan kirim bukti pembayaran QRIS terlebih dahulu untuk pelunasan sisa.`);
        return;
    }
    if (metode === 'Transfer Bank' && !pelunasanProofDataUrl) {
        alert('Silakan upload bukti pembayaran transfer bank untuk pelunasan sisa.');
        return;
    }

    const db = getDB();
    const order = db.pesanan.find(p => p.id === activePelunasanOrderId);
    if (!order) return;

    const sisaDilunasi = order.sisaPembayaran || 0;

    if (metode === 'QRIS') {
        order.buktiPelunasanQris = pelunasanQrisProofDataUrl;
    } else {
        order.buktiPelunasan = pelunasanProofDataUrl;
    }

    advanceOrderToShippingAfterSettlement(order, metode);

    saveDB(db);
    closePelunasanModal();
    renderUserOrders();
    alert(`Bukti pelunasan sisa DP 50% (${formatRupiah(sisaDilunasi)}) via ${metode} terkirim! Pesanan ${order.id} otomatis diteruskan ke pengiriman (${order.statusPesanan}).`);
}

// =====================================================================
// 3. RIWAYAT PESANAN, BATALKAN PESANAN (POTONGAN 2%) & RESI J&T
// =====================================================================

function calculateCancellationFee(order) {
    const basisDana = Math.max(0, order.nominalBayarSekarang ?? order.total ?? 0);
    const potonganBatal = Math.round(basisDana * POTONGAN_BATAL_RATE);
    const estimasiRefund = Math.max(0, basisDana - potonganBatal);
    return { basisDana, potonganBatal, estimasiRefund };
}

function applyCancellationToOrder(order, alasan = 'Pelanggan berubah pikiran tidak jadi beli') {
    const { potonganBatal, estimasiRefund } = calculateCancellationFee(order);
    order.statusPesanan = 'Dibatalkan';
    order.permintaanPelunasanAktif = false;
    order.pesanPelunasan = '';
    order.alasanBatal = alasan;
    order.potonganBatal = potonganBatal;
    order.estimasiRefund = estimasiRefund;
    return { potonganBatal, estimasiRefund };
}

function cancelCustomerOrder(orderId) {
    const db = getDB();
    const order = db.pesanan.find(p => p.id === orderId);
    if (!order) return;

    if (order.statusPesanan === 'Dibatalkan') {
        alert(`Pesanan ${orderId} sudah dibatalkan sebelumnya.`);
        return;
    }

    if (order.statusPesanan === 'Sedang Diantar' || order.statusPesanan === 'Selesai') {
        alert(`Pesanan ${orderId} sudah berstatus "${order.statusPesanan}" sehingga tidak dapat dibatalkan langsung oleh pelanggan.`);
        return;
    }

    const { potonganBatal, estimasiRefund } = calculateCancellationFee(order);

    const konfirmasi = confirm(
        `Batalkan pesanan ${order.id} (${order.produkNama}) karena berubah pikiran tidak jadi beli?\n\nPotongan pembatalan (2%): ${formatRupiah(potonganBatal)}\nEstimasi dana kembali: ${formatRupiah(estimasiRefund)}`
    );
    if (!konfirmasi) return;

    applyCancellationToOrder(order, 'Pelanggan berubah pikiran tidak jadi beli');

    saveDB(db);
    renderUserOrders();
    alert(`Pesanan ${order.id} dibatalkan dengan potongan 2% (${formatRupiah(potonganBatal)}). Estimasi dana kembali: ${formatRupiah(estimasiRefund)}.`);
}

function getOrderStatusBadgeClass(status) {
    if (status === 'Selesai' || status === 'Sedang Diantar') {
        return 'bg-emerald-100 text-emerald-700';
    }
    if (status === 'Dibatalkan') {
        return 'bg-red-100 text-red-700';
    }
    if (status === 'Menunggu Pelunasan') {
        return 'bg-orange-100 text-orange-700';
    }
    return 'bg-amber-100 text-amber-700';
}

function renderUserOrders() {
    const db = getDB();
    const container = document.getElementById('user-orders-list');
    if (!container) return;

    if (db.pesanan.length === 0) {
        container.innerHTML = `<p class="text-xs text-slate-400 italic">Belum ada riwayat pesanan.</p>`;
        return;
    }

    container.innerHTML = db.pesanan.map(order => {
        const isCancelled = order.statusPesanan === 'Dibatalkan';
        const canCancel = !isCancelled && order.statusPesanan !== 'Sedang Diantar' && order.statusPesanan !== 'Selesai';
        const permintaanAktif = !isCancelled && Boolean(order.permintaanPelunasanAktif || order.statusPesanan === 'Menunggu Pelunasan' || order.statusPesanan === 'Belanja');
        const targetPelanggan = order.customerName || getCurrentCustomerInfo().nama;
        const { potonganBatal, estimasiRefund } = isCancelled
            ? {
                potonganBatal: order.potonganBatal ?? calculateCancellationFee(order).potonganBatal,
                estimasiRefund: order.estimasiRefund ?? calculateCancellationFee(order).estimasiRefund
            }
            : calculateCancellationFee(order);

        return `
        <div class="bg-white p-5 rounded-2xl shadow border border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 ${isCancelled ? 'opacity-80' : ''}">
            <div class="space-y-1">
                <div class="flex flex-wrap items-center gap-2">
                    <span class="text-xs font-extrabold bg-slate-100 text-sungDark px-2.5 py-1 rounded-lg">${order.id}</span>
                    <span class="text-xs font-bold px-2.5 py-1 rounded-lg ${getOrderStatusBadgeClass(order.statusPesanan)}">${order.statusPesanan}</span>
                    <span class="text-xs font-bold px-2.5 py-1 rounded-lg bg-teal-50 text-sungTeal">${order.skemaPembayaran || 'DP 50%'}</span>
                </div>
                <h4 class="font-bold text-sungDark text-base">${order.produkNama}</h4>
                <p class="text-xs text-slate-500">Pelanggan: <strong>${targetPelanggan}</strong> • Pengiriman: <strong class="text-sungTeal">${order.kurirPengiriman || 'J&T Express'}</strong></p>
                <p class="text-xs text-slate-500">
                    Dibayar: <strong class="text-sungTeal">${formatRupiah(order.nominalBayarSekarang ?? order.total)}</strong> / Total: <strong>${formatRupiah(order.total)}</strong>
                    (${order.metodeBayar} - ${order.statusBayar})
                </p>
                ${isCancelled ? `
                    <div class="mt-2 p-2.5 rounded-xl bg-red-50 border border-red-200 space-y-1">
                        <p class="text-xs font-semibold text-red-700">
                            Dibatalkan: ${order.alasanBatal || 'Pelanggan berubah pikiran tidak jadi beli'}.
                        </p>
                        <p class="text-xs text-red-700">
                            Potongan Pembatalan (2%): <strong>${formatRupiah(potonganBatal)}</strong> • Estimasi Dana Kembali: <strong>${formatRupiah(estimasiRefund)}</strong>
                        </p>
                    </div>
                ` : ''}
                ${!isCancelled && order.sisaPembayaran > 0 ? `
                    <div class="mt-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                        <p class="text-xs font-semibold text-amber-800">
                            ${permintaanAktif
                                ? `Menunggu Pelunasan sisa DP 50% sebesar <strong>${formatRupiah(order.sisaPembayaran)}</strong> — admin telah mengirim chat permintaan pelunasan ke <strong>${targetPelanggan}</strong>. Setelah bukti pembayaran dikirim, pesanan otomatis ke pengiriman.`
                                : `Sisa tagihan DP 50%: <strong>${formatRupiah(order.sisaPembayaran)}</strong> untuk <strong>${targetPelanggan}</strong> (notifikasi chat admin dikirim saat permintaan pelunasan aktif).`}
                        </p>
                        <button type="button" onclick="openPelunasanModal('${order.id}')" class="bg-sungOrange hover:opacity-95 text-white text-xs font-bold px-3.5 py-1.5 rounded-lg transition">
                            Lunasi Sisa DP 50% Sekarang (QRIS / Transfer Bank)
                        </button>
                    </div>
                ` : ''}
                ${order.noResi ? `
                    <div class="mt-2 inline-flex items-center gap-2 bg-red-50 border border-red-200 px-3 py-1.5 rounded-xl">
                        <span class="text-xs text-slate-600">No. Resi J&T:</span>
                        <strong class="text-xs font-mono font-bold text-red-600 select-all">${order.noResi}</strong>
                        <button onclick="copyResi('${order.noResi}')" class="text-xs bg-white border px-2 py-0.5 rounded hover:bg-slate-100">Salin</button>
                    </div>
                ` : (!isCancelled ? '<p class="text-xs text-slate-400 italic mt-1">Nomor resi J&T akan diinput oleh owner saat paket dikirim.</p>' : '')}
            </div>

            <div class="flex flex-wrap items-center gap-2 shrink-0">
                ${canCancel ? `
                    <button type="button" onclick="cancelCustomerOrder('${order.id}')" class="bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-bold px-3.5 py-2.5 rounded-xl transition">
                        Batalkan Pesanan
                    </button>
                ` : ''}
                ${order.noResi && !isCancelled ? `
                    <a href="https://jet.co.id/track" target="_blank" class="bg-red-600 hover:bg-red-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow transition flex items-center gap-2">
                        <i class="fa-solid fa-truck-fast"></i> Lacak di J&T
                    </a>
                ` : ''}
            </div>
        </div>
    `;
    }).join('');
}

function copyResi(resi) {
    navigator.clipboard.writeText(resi);
    alert(`Nomor resi ${resi} berhasil disalin!`);
}

// =====================================================================
// 4. PROFIL PELANGGAN & RESET PASSWORD
// =====================================================================

function loadProfileToForm() {
    const activeCust = JSON.parse(localStorage.getItem('sung_az_active_customer'));
    if (activeCust) {
        if (document.getElementById('prof-nama')) document.getElementById('prof-nama').value = activeCust.nama || '';
        if (document.getElementById('prof-wa')) document.getElementById('prof-wa').value = activeCust.wa || '';
        if (document.getElementById('prof-alamat')) document.getElementById('prof-alamat').value = activeCust.alamat || '';
    }
}

function saveUserProfile(e) {
    e.preventDefault();
    const nama = document.getElementById('prof-nama').value;
    const wa = document.getElementById('prof-wa').value;
    const alamat = document.getElementById('prof-alamat').value;

    const activeCust = JSON.parse(localStorage.getItem('sung_az_active_customer')) || {};
    const oldEmail = activeCust.email;
    activeCust.nama = nama;
    activeCust.wa = wa;
    activeCust.alamat = alamat;

    localStorage.setItem('sung_az_active_customer', JSON.stringify(activeCust));

    if (oldEmail) {
        const customers = JSON.parse(localStorage.getItem('sung_az_customers')) || [];
        const idx = customers.findIndex(c => c.email === oldEmail);
        if (idx !== -1) {
            customers[idx].nama = nama;
            customers[idx].wa = wa;
            customers[idx].alamat = alamat;
            localStorage.setItem('sung_az_customers', JSON.stringify(customers));
        }
    }

    alert('Profil dan alamat berhasil diperbarui!');
    renderUserOrders();
    renderAdminChatLog();
}

function changeLoggedInCustomerPassword(e) {
    e.preventDefault();
    const newPass = document.getElementById('prof-new-password')?.value || '';
    const confirmPass = document.getElementById('prof-confirm-password')?.value || '';

    if (newPass.length < 6) {
        alert('Kata sandi baru minimal harus 6 karakter.');
        return;
    }

    if (newPass !== confirmPass) {
        alert('Konfirmasi kata sandi baru tidak cocok!');
        return;
    }

    const activeCust = JSON.parse(localStorage.getItem('sung_az_active_customer') || 'null');
    if (activeCust && activeCust.email) {
        activeCust.pass = newPass;
        localStorage.setItem('sung_az_active_customer', JSON.stringify(activeCust));

        const customers = JSON.parse(localStorage.getItem('sung_az_customers')) || [];
        const idx = customers.findIndex(c => c.email.toLowerCase() === activeCust.email.toLowerCase());
        if (idx !== -1) {
            customers[idx].pass = newPass;
            localStorage.setItem('sung_az_customers', JSON.stringify(customers));
        }
    }

    e.target.reset();
    alert('Kata sandi akun pelanggan berhasil diperbarui!');
}

function logoutCustomer() {
    if (confirm('Apakah Anda yakin ingin keluar dari akun?')) {
        localStorage.removeItem('sung_az_customer_logged_in');
        localStorage.removeItem('sung_az_active_customer');
        window.location.href = 'login-pelanggan.html';
    }
}

// =====================================================================
// 5. CUSTOM REQUEST JASTIP
// =====================================================================

function openRequestModal() {
    document.getElementById('request-modal').classList.remove('hidden');
}

function submitCustomRequest(e) {
    e.preventDefault();
    const db = getDB();

    const namaBarang = document.getElementById('req-nama').value;
    const hargaAsli = parseInt(document.getElementById('req-harga').value) || 0;
    const link = document.getElementById('req-link').value;
    const catatan = document.getElementById('req-catatan').value;

    const newCustomProduct = {
        id: db.produk.length ? Math.max(...db.produk.map(p => p.id)) + 1 : 1,
        nama_produk: `[Request] ${namaBarang} (${catatan || 'Custom'})`,
        kategori: 'Request Jastip',
        harga_asli: hargaAsli,
        biaya_jastip: Math.round(hargaAsli * 0.1),
        gambar_url: 'https://images.unsplash.com/photo-1526738549149-8e07eca6c147?w=500',
        deskripsi: `Link: ${link} | Catatan: ${catatan}`,
        is_custom_request: true,
        status_verifikasi: 'Disetujui'
    };

    db.produk.unshift(newCustomProduct);
    saveDB(db);

    document.getElementById('request-modal').classList.add('hidden');
    alert('Request jastip custom berhasil dikirim dan ditambahkan ke katalog!');
    renderKatalog('Semua');
}

// =====================================================================
// 6. ADMIN WEB / BANTUAN TANYA JAWAB (TERTARGET KE PELANGGAN)
// =====================================================================

function toggleAdminHelpModal() {
    const modal = document.getElementById('admin-help-modal');
    if (!modal) return;
    modal.classList.toggle('hidden');
    if (!modal.classList.contains('hidden')) {
        renderAdminChatLog();
    }
}

function fillAdminQuestion(text) {
    const input = document.getElementById('admin-help-input');
    if (input) {
        input.value = text;
        input.focus();
    }
}

function sendAdminQuestion(e) {
    e.preventDefault();
    const input = document.getElementById('admin-help-input');
    if (!input) return;

    const question = input.value.trim();
    if (!question) return;

    const cust = getCurrentCustomerInfo();
    const messages = JSON.parse(localStorage.getItem('sung_az_admin_messages')) || [];
    messages.unshift({
        id: 'MSG-' + Date.now(),
        sender: cust.nama,
        targetCustomerName: cust.nama,
        targetCustomerEmail: cust.email,
        question: question,
        reply: '',
        repliedAt: '',
        time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
    });

    localStorage.setItem('sung_az_admin_messages', JSON.stringify(messages));
    input.value = '';
    renderAdminChatLog();
}

function renderAdminChatLog() {
    const logContainer = document.getElementById('admin-chat-log');
    if (!logContainer) return;

    const cust = getCurrentCustomerInfo();
    const allMessages = JSON.parse(localStorage.getItem('sung_az_admin_messages')) || [];
    const messages = allMessages.filter(m => isMessageForCurrentCustomer(m, cust));

    if (messages.length === 0) {
        logContainer.innerHTML = `<p class="text-slate-400 italic">Belum ada chat atau notifikasi tagihan untuk ${cust.nama}.</p>`;
        return;
    }

    logContainer.innerHTML = messages.map(m => {
        const tujuanLabel = m.targetCustomerName ? ` → ${m.targetCustomerName}` : '';
        return `
        <div class="bg-white p-2.5 rounded-lg border space-y-1">
            <div class="flex justify-between text-[10px] text-slate-400">
                <strong class="text-sungDark">${m.sender}${tujuanLabel}</strong>
                <span>${m.time}</span>
            </div>
            <p class="text-slate-700 font-medium">${m.question}</p>
            ${m.reply
                ? `<p class="text-sungTeal bg-teal-50/70 p-1.5 rounded text-[11px]"><strong>Balasan Admin${m.repliedAt ? ` (${m.repliedAt})` : ''}:</strong> ${m.reply}</p>`
                : `<p class="text-amber-600 bg-amber-50 p-1.5 rounded text-[11px] italic">Menunggu jawaban dari Admin / Owner...</p>`
            }
        </div>
    `;
    }).join('');
}

// =====================================================================
// 7. DASHBOARD OWNER, UPLOAD FOTO, RESI J&T & JAWAB PERTANYAAN (OWNER.HTML)
// =====================================================================

function previewOwnerProductImage(event) {
    const file = event.target.files[0];
    const preview = document.getElementById('new-prod-preview');
    if (file && preview) {
        const reader = new FileReader();
        reader.onload = function(e) {
            preview.src = e.target.result;
            preview.classList.remove('hidden');
        };
        reader.readAsDataURL(file);
    } else if (preview) {
        preview.classList.add('hidden');
        preview.src = '';
    }
}

function renderOwnerDashboard() {
    const db = getDB();

    const totalPendapatan = db.pesanan.reduce((sum, p) => {
        const isPaid = p.statusBayar === 'Lunas' || p.statusBayar === 'DP 50% Lunas' || (p.statusBayar && p.statusBayar.includes('Bukti'));
        if (!isPaid) return sum;
        if (p.statusPesanan === 'Dibatalkan') {
            const fee = p.potonganBatal ?? calculateCancellationFee(p).potonganBatal;
            return sum + fee;
        }
        return sum + (p.nominalBayarSekarang ?? p.total);
    }, 0);

    if (document.getElementById('stat-pendapatan')) document.getElementById('stat-pendapatan').innerText = formatRupiah(totalPendapatan);
    if (document.getElementById('stat-masuk')) document.getElementById('stat-masuk').innerText = `${db.pesanan.length} Pesanan`;
    if (document.getElementById('stat-selesai')) document.getElementById('stat-selesai').innerText = `${db.pesanan.filter(p => p.statusPesanan === 'Selesai').length} Pesanan`;

    const tbody = document.getElementById('owner-orders-table');
    if (tbody) {
        tbody.innerHTML = db.pesanan.map(order => {
            const isCancelled = order.statusPesanan === 'Dibatalkan';
            const feeBatal = order.potonganBatal ?? calculateCancellationFee(order).potonganBatal;
            return `
            <tr class="hover:bg-slate-50">
                <td class="p-3 font-mono font-bold text-xs">${order.id}</td>
                <td class="p-3">
                    <p class="font-bold text-sungDark">${order.produkNama}</p>
                    <span class="block text-[11px] text-slate-600">Pelanggan: <strong>${order.customerName || 'Pelanggan'}</strong></span>
                    <span class="text-xs text-red-600 font-semibold">${order.kurirPengiriman || 'J&T Express'}</span>
                    ${order.qrisTujuan ? `<span class="block text-[11px] text-slate-500">QRIS: ${order.qrisTujuan}</span>` : ''}
                    ${isCancelled ? `<span class="block text-[11px] text-red-600 font-medium mt-0.5">${order.alasanBatal || 'Pesanan dibatalkan'} (Potongan 2%: ${formatRupiah(feeBatal)})</span>` : ''}
                    ${order.buktiQris ? `<a href="${order.buktiQris}" target="_blank" class="block text-[11px] text-sungTeal underline mt-0.5">Lihat Bukti QRIS</a>` : ''}
                    ${order.buktiTransfer ? `<a href="${order.buktiTransfer}" target="_blank" class="block text-[11px] text-sungTeal underline mt-0.5">Lihat Bukti Transfer</a>` : ''}
                    ${order.buktiPelunasanQris ? `<a href="${order.buktiPelunasanQris}" target="_blank" class="block text-[11px] text-emerald-700 underline mt-0.5">Lihat Bukti Pelunasan QRIS</a>` : ''}
                    ${order.buktiPelunasan ? `<a href="${order.buktiPelunasan}" target="_blank" class="block text-[11px] text-emerald-700 underline mt-0.5">Lihat Bukti Pelunasan</a>` : ''}
                </td>
                <td class="p-3">
                    <p class="font-bold">Bayar: ${formatRupiah(order.nominalBayarSekarang ?? order.total)}</p>
                    <span class="text-xs text-slate-500">Total: ${formatRupiah(order.total)} • ${order.metodeBayar} (${order.skemaPembayaran || 'DP 50%'})</span>
                    ${(order.sisaPembayaran || 0) > 0 && !isCancelled ? `<span class="block text-[11px] font-semibold text-amber-700">Sisa DP 50%: ${formatRupiah(order.sisaPembayaran)}</span>` : ''}
                </td>
                <td class="p-3">
                    <button onclick="togglePaymentStatus('${order.id}')" class="text-xs font-bold px-2.5 py-1 rounded-lg ${order.statusBayar === 'Lunas' || order.statusBayar === 'DP 50% Lunas' || (order.statusBayar && order.statusBayar.includes('Bukti')) ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}">
                        ${order.statusBayar}
                    </button>
                </td>
                <td class="p-3">
                    <select onchange="updateOrderStatus('${order.id}', this.value)" class="border rounded-lg p-1.5 text-xs bg-white">
                        <option value="Pending" ${order.statusPesanan === 'Pending' ? 'selected' : ''}>Pending</option>
                        <option value="Menunggu Pelunasan" ${order.statusPesanan === 'Menunggu Pelunasan' ? 'selected' : ''}>Menunggu Pelunasan (DP 50%)</option>
                        <option value="Diproses" ${order.statusPesanan === 'Diproses' ? 'selected' : ''}>Diproses (Penerimaan Pesanan)</option>
                        <option value="Belanja" ${order.statusPesanan === 'Belanja' ? 'selected' : ''}>Belanja (Permintaan Pelunasan)</option>
                        <option value="Sedang Diantar" ${order.statusPesanan === 'Sedang Diantar' ? 'selected' : ''}>Dikirim via J&T</option>
                        <option value="Selesai" ${order.statusPesanan === 'Selesai' ? 'selected' : ''}>Selesai</option>
                        <option value="Dibatalkan" ${order.statusPesanan === 'Dibatalkan' ? 'selected' : ''}>Dibatalkan</option>
                    </select>
                </td>
                <td class="p-3">
                    <div class="flex items-center gap-1.5">
                        <input type="text" id="resi-input-${order.id}" value="${order.noResi || ''}" placeholder="No. Resi J&T..." class="border rounded-lg px-2 py-1 text-xs w-28 font-mono">
                        <button onclick="saveOrderResi('${order.id}')" class="bg-sungTeal hover:bg-sungDark text-white text-xs font-bold px-2 py-1 rounded-lg">Simpan</button>
                    </div>
                </td>
            </tr>
        `;
        }).join('');
    }

    const prodList = document.getElementById('owner-product-list');
    if (prodList) {
        prodList.innerHTML = db.produk.map(item => `
            <div class="flex items-center justify-between p-3 border rounded-xl bg-slate-50 text-xs gap-3">
                <div class="flex items-center gap-3">
                    <img src="${item.gambar_url || 'https://images.unsplash.com/photo-1526738549149-8e07eca6c147?w=500'}" alt="${item.nama_produk}" class="w-12 h-12 rounded-lg object-cover border bg-white shrink-0">
                    <div>
                        <span class="font-bold text-sungDark text-sm">${item.nama_produk}</span>
                        <span class="text-slate-500 block">Kategori: ${item.kategori} | Harga: ${formatRupiah(item.harga_asli)} + Fee: ${formatRupiah(item.biaya_jastip)}</span>
                    </div>
                </div>
                <button onclick="deleteProduct(${item.id})" class="text-red-500 hover:text-red-700 font-bold px-2 py-1"><i class="fa-solid fa-trash"></i></button>
            </div>
        `).join('');
    }

    renderOwnerQuestions();
}

function renderOwnerQuestions() {
    const container = document.getElementById('owner-questions-list');
    const badge = document.getElementById('owner-msg-count');
    if (!container) return;

    const messages = JSON.parse(localStorage.getItem('sung_az_admin_messages')) || [];
    if (badge) {
        const belumDibalas = messages.filter(m => !m.reply).length;
        badge.innerText = `${messages.length} Pertanyaan (${belumDibalas} Belum Dijawab)`;
    }

    if (messages.length === 0) {
        container.innerHTML = `<p class="text-xs text-slate-400 italic">Belum ada pertanyaan dari pelanggan.</p>`;
        return;
    }

    container.innerHTML = messages.map(m => {
        const tujuanText = m.targetCustomerName ? ` → Kepada: ${m.targetCustomerName}` : '';
        return `
        <div class="p-4 border rounded-xl bg-slate-50 space-y-2.5 text-xs">
            <div class="flex flex-wrap justify-between items-center gap-2">
                <div class="flex items-center gap-2">
                    <span class="font-bold text-sungDark text-sm">${m.sender}${tujuanText}</span>
                    <span class="text-[11px] text-slate-400">${m.time || ''}</span>
                </div>
                <span class="px-2.5 py-0.5 rounded-full font-bold text-[11px] ${m.reply ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}">
                    ${m.reply ? 'Sudah Dijawab' : 'Perlu Dijawab'}
                </span>
            </div>

            <p class="text-slate-700 bg-white p-2.5 rounded-lg border font-medium">${m.question}</p>

            ${m.reply ? `
                <div class="bg-teal-50 border border-sungTeal/20 p-2.5 rounded-lg text-sungTeal">
                    <span class="font-bold">Jawaban Anda${m.repliedAt ? ` (${m.repliedAt})` : ''}:</span>
                    <p class="mt-0.5 text-slate-800">${m.reply}</p>
                </div>
            ` : ''}

            <div class="flex flex-col sm:flex-row gap-2 pt-1">
                <input type="text" id="reply-input-${m.id}" value="${m.reply || ''}" placeholder="Tulis chat / jawaban untuk ${m.targetCustomerName || m.sender}..." class="flex-1 border rounded-lg px-3 py-2 text-xs bg-white focus:ring-2 focus:ring-sungTeal outline-none">
                <button type="button" onclick="ownerReplyQuestion('${m.id}')" class="bg-sungTeal hover:bg-sungDark text-white font-bold px-4 py-2 rounded-lg text-xs shrink-0 transition">
                    ${m.reply ? 'Perbarui Chat' : 'Kirim Chat ke Pelanggan'}
                </button>
            </div>
        </div>
    `;
    }).join('');
}

function ownerReplyQuestion(msgId) {
    const input = document.getElementById(`reply-input-${msgId}`);
    if (!input) return;

    const replyText = input.value.trim();
    if (!replyText) {
        alert('Silakan tulis chat / jawaban terlebih dahulu.');
        return;
    }

    const messages = JSON.parse(localStorage.getItem('sung_az_admin_messages')) || [];
    const target = messages.find(m => m.id === msgId);
    if (!target) return;

    target.reply = replyText;
    target.repliedAt = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

    localStorage.setItem('sung_az_admin_messages', JSON.stringify(messages));
    renderOwnerQuestions();
    renderAdminChatLog();
    alert(`Chat untuk ${target.targetCustomerName || target.sender} berhasil dikirim!`);
}

function togglePaymentStatus(orderId) {
    const db = getDB();
    const order = db.pesanan.find(p => p.id === orderId);
    if (order) {
        order.statusBayar = order.statusBayar === 'Lunas' || order.statusBayar === 'DP 50% Lunas' ? 'Menunggu Verifikasi' : 'Lunas';
        saveDB(db);
        renderOwnerDashboard();
    }
}

function updateOrderStatus(orderId, status) {
    const db = getDB();
    const order = db.pesanan.find(p => p.id === orderId);
    if (order) {
        order.statusPesanan = status;
        if (status === 'Dibatalkan') {
            applyCancellationToOrder(order, order.alasanBatal || 'Pesanan dibatalkan');
        } else if ((status === 'Menunggu Pelunasan' || status === 'Belanja' || status === 'Sedang Diantar') && (order.sisaPembayaran || 0) > 0) {
            triggerAutoSettlementRequest(order);
        }
        saveDB(db);
        renderOwnerDashboard();
    }
}

function saveOrderResi(orderId) {
    const db = getDB();
    const resiVal = document.getElementById(`resi-input-${orderId}`).value.trim();
    const order = db.pesanan.find(p => p.id === orderId);
    if (order) {
        order.noResi = resiVal;
        if (resiVal !== '') {
            order.statusPesanan = 'Sedang Diantar';
            if ((order.sisaPembayaran || 0) > 0) {
                triggerAutoSettlementRequest(order);
            }
        }
        saveDB(db);
        renderOwnerDashboard();
        alert(`Nomor resi J&T berhasil disimpan untuk pesanan ${orderId}!`);
    }
}

function ownerAddProduct(e) {
    e.preventDefault();
    const db = getDB();

    const nama = document.getElementById('new-prod-nama').value;
    const kategori = document.getElementById('new-prod-kat').value;
    const harga = parseInt(document.getElementById('new-prod-harga').value) || 0;
    const fee = parseInt(document.getElementById('new-prod-fee').value) || 0;
    const fotoInput = document.getElementById('new-prod-foto');

    const simpanKeKatalog = (gambarDataUrl) => {
        const newProd = {
            id: db.produk.length ? Math.max(...db.produk.map(p => p.id)) + 1 : 1,
            nama_produk: nama,
            kategori: kategori,
            harga_asli: harga,
            biaya_jastip: fee,
            gambar_url: gambarDataUrl,
            deskripsi: `Produk jastip ${nama} dari SUNG AZ.`,
            is_custom_request: false,
            status_verifikasi: 'Disetujui'
        };

        db.produk.unshift(newProd);
        saveDB(db);
        renderOwnerDashboard();

        alert(`Produk "${nama}" beserta fotonya berhasil ditambahkan ke katalog!`);
        e.target.reset();

        const preview = document.getElementById('new-prod-preview');
        if (preview) {
            preview.classList.add('hidden');
            preview.src = '';
        }
    };

    if (fotoInput && fotoInput.files && fotoInput.files[0]) {
        const file = fotoInput.files[0];
        if (file.size > 1.5 * 1024 * 1024) {
            alert('Ukuran foto terlalu besar! Gunakan foto di bawah 1,5 MB.');
            return;
        }

        const reader = new FileReader();
        reader.onload = function(event) {
            simpanKeKatalog(event.target.result);
        };
        reader.readAsDataURL(file);
    } else {
        simpanKeKatalog('https://images.unsplash.com/photo-1526738549149-8e07eca6c147?w=500');
    }
}

function deleteProduct(productId) {
    if (confirm('Hapus produk ini dari katalog?')) {
        const db = getDB();
        db.produk = db.produk.filter(p => p.id !== productId);
        saveDB(db);
        renderOwnerDashboard();
    }
}
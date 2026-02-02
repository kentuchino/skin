// --- 1. Supabase 初期設定 ---
const SUPABASE_URL = 'https://yzqmfljnazhcltlanoyj.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl6cW1mbGpuYXpoY2x0bGFub3lqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk5NzM3NjYsImV4cCI6MjA4NTU0OTc2Nn0.CBs_GEttLOiCQsiOiA43ChEYncRkhOEx86D7pgCRSM0';
const { createClient } = window.supabase;
const _supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

let currentRoomId = null;
let currentFloorId = null; 
let floors = [];           

// --- 2. 薬剤マスタ ---
const MED_MASTER = [
    { name: "プロペト・ワセリン", step: "患部を清拭後、薄く展延する。" },
    { name: "ヒルロイド軟膏", step: "乾燥部位に優しく刷り込む。" },
    { name: "アズノール軟膏", step: "発赤部位に厚めに塗布する。" },
    { name: "亜鉛華軟膏", step: "リント布にのばして貼付、または直接塗布。" },
    { name: "ゲーベンクリーム", step: "厚さ2-3mmで患部に直接塗布。滅菌手袋使用。" },
    { name: "アクトシン軟膏", step: "患部の清浄後、直接塗布する。" },
    { name: "リンデロン軟膏", step: "炎症部位にのみ、薄く塗布。" },
    { name: "ゲンタシン軟膏", step: "感染部位に塗布。広範囲は避ける。" }
];

// --- 3. 初期化・ログイン ---
function login() {
    if (document.getElementById('app-password').value === "1234") {
        document.getElementById('login-screen').classList.add('hidden');
        document.getElementById('main-screen').classList.remove('hidden');
        initApp();
    } else { alert("パスワードが違います"); }
}

async function initApp() {
    await loadFloors();       
    await loadRooms();        
    renderMedCheckboxes();    
    setupBodySelector();      
    listenChanges();          
}

// --- 4. フロア・部屋一覧（視認性強化版） ---
async function loadFloors() {
    const { data } = await _supabase.from('floors').select('*').order('display_order');
    floors = data || [];
    
    // 【追加】保存されているフロアIDを取得
    const savedFloorId = localStorage.getItem('lastFloorId');

    const container = document.getElementById('floor-selector');
    container.innerHTML = floors.map((f, idx) => {
        // 保存されたIDがある場合はそれを、なければ最初のフロアを初期表示に設定
        if (!currentFloorId) {
            if (savedFloorId && floors.some(fl => fl.id === savedFloorId)) {
                currentFloorId = savedFloorId;
            } else if (idx === 0) {
                currentFloorId = f.id;
            }
        }
        
        return `<button class="floor-btn ${currentFloorId === f.id ? 'active' : ''}" onclick="switchFloor('${f.id}')">${f.name}</button>`;
    }).join('');
}

function switchFloor(id) {
    currentFloorId = id;
    
    // 【追加】選択したフロアIDをブラウザに保存
    localStorage.setItem('lastFloorId', id);
    
    loadFloors(); 
    loadRooms();  
}

async function loadRooms() {
    const { data: rooms } = await _supabase.from('rooms').select('*').eq('floor_id', currentFloorId).order('room_number');
    const { data: injuries } = await _supabase.from('injuries').select('*').neq('status', 'closed');
    const grid = document.getElementById('room-grid');
    
    grid.innerHTML = (rooms || []).map(r => {
        const myInjuries = (injuries || []).filter(i => i.room_id === r.id);
        const hasActive = myInjuries.length > 0;
        
        return `
            <div class="room-card ${hasActive ? 'status-active' : 'status-ok'}" onclick='openRoom("${r.id}", "${r.room_number}")'>
                <div class="room-header">
                    <span class="room-no">${r.room_number}</span>
                    ${hasActive ? '<span class="alert-badge">⚠️ 処置中</span>' : '<span class="ok-badge">✅ 良好</span>'}
                </div>
                <div class="room-body">
                    ${myInjuries.map(i => `
                        <div class="injury-tag-item">
                            <span class="injury-cat-mini">${i.category}</span>
                            <span class="injury-part-mini">${i.body_part.split(' : ')[0]}</span>
                        </div>
                    `).join('') || '<div class="no-issue-msg">トラブルなし</div>'}
                </div>
            </div>`;
    }).join('');
}

// --- 5. 入力フォーム連動 ---
function toggleTimingOther() {
    const isOtherChecked = document.querySelector('input[value="timing-other-opt"]').checked;
    document.getElementById('timing-other').classList.toggle('hidden', !isOtherChecked);
}

function renderMedCheckboxes() {
    const container = document.getElementById('medicine-checkboxes');
    let html = MED_MASTER.map((m, i) => `
        <label class="med-item"><input type="checkbox" name="medicine" value="${i}" onchange="updateMedLogic()"> ${m.name}</label>
    `).join('');
    html += `<label class="med-item"><input type="checkbox" name="medicine" value="other" onchange="updateMedLogic()"> その他</label>`;
    container.innerHTML = html;
}

function updateMedLogic() {
    const checked = Array.from(document.querySelectorAll('input[name="medicine"]:checked'));
    document.getElementById('medicine-other').classList.toggle('hidden', !checked.some(c => c.value === "other"));

    if (checked.length > 0) {
        const steps = checked.filter(c => c.value !== "other").map(c => `【${MED_MASTER[c.value].name}】\n${MED_MASTER[c.value].step}`);
        document.getElementById('method').value = checked.length > 1 ? "⚠️薬剤ミックス指示\n---\n" + steps.join('\n\n') : steps.join('\n\n');
    } else { document.getElementById('method').value = ""; }
}

function setupBodySelector() {
    document.querySelectorAll('.part-svg').forEach(p => {
        p.onclick = function() {
            document.querySelectorAll('.part-svg').forEach(el => el.classList.remove('selected'));
            this.classList.add('selected');
            document.getElementById('body-part').value = this.dataset.part;
            document.getElementById('body-part-detail').focus();
        };
    });
}

// --- 6. モーダル展開 (1.継続 2.登録 3.履歴) ---
async function openRoom(id, num) {
    currentRoomId = id;
    document.getElementById('modal-room-number').innerText = num + "号室";
    document.getElementById('record-form').reset();
    document.getElementById('medicine-other').classList.add('hidden');
    document.getElementById('timing-other').classList.add('hidden');
    document.querySelectorAll('.part-svg').forEach(el => el.classList.remove('selected'));
    
    // スクロールをトップへ
    const container = document.querySelector('.modal-body-container');
    if(container) container.scrollTop = 0;

    const [currentRes, historyRes] = await Promise.all([
        _supabase.from('injuries').select('*, treatments(*)').eq('room_id', id).neq('status', 'closed'),
        _supabase.from('injuries').select('*, treatments(*)').eq('room_id', id).eq('status', 'closed').order('created_at', {ascending: false}).limit(5)
    ]);

    // 継続中の処置
    document.getElementById('active-treatments-area').classList.toggle('hidden', !currentRes.data?.length);
    document.getElementById('active-list').innerHTML = (currentRes.data || []).map(i => {
        const t = i.treatments[0] || {};
        return `
            <div class="active-treatment-card">
                <div class="card-tag">継続中</div>
                <div class="card-header"><span class="category-badge">${i.category}</span><span class="part-text">${i.body_part}</span></div>
                <div class="treatment-detail">${(t.method || "").replace(/\n/g, '<br>')}</div>
                <button class="complete-btn" onclick="complete('${i.id}')">治癒・完了を確認</button>
            </div>`;
    }).join('');

    // 履歴表示
    document.getElementById('history-list').innerHTML = (historyRes.data || []).map(h => `
        <div class="history-item-row">
            <div class="history-date">${new Date(h.created_at).toLocaleDateString()}</div>
            <div class="history-content">
                <span class="history-cat">${h.category}</span><span class="history-part">${h.body_part}</span>
                <div class="history-method">${h.treatments[0]?.method || "指示なし"}</div>
            </div>
        </div>`).join('') || '<p class="no-data">履歴はありません</p>';

    document.getElementById('detail-modal').classList.remove('hidden');
}

// --- 7. 保存処理 (保護方法を包含) ---
document.getElementById('record-form').onsubmit = async (e) => {
    e.preventDefault();

    const timingElements = Array.from(document.querySelectorAll('input[name="timing"]:checked'));
    const timings = timingElements.map(el => el.value === "timing-other-opt" ? document.getElementById('timing-other').value : el.value);
    
    const meds = Array.from(document.querySelectorAll('input[name="medicine"]:checked')).map(c => 
        c.value === "other" ? document.getElementById('medicine-other').value : MED_MASTER[c.value].name
    );
    
    const bodyPartFull = document.getElementById('body-part').value + (document.getElementById('body-part-detail').value ? ` : ${document.getElementById('body-part-detail').value}` : "");
    const protection = document.getElementById('protection-type').value;

    const { data: inj } = await _supabase.from('injuries').insert([{
        room_id: currentRoomId,
        category: document.getElementById('category').value === "その他" ? document.getElementById('category-other').value : document.getElementById('category').value,
        body_part: bodyPartFull,
        size: document.getElementById('wound-size').value,
        status: 'active'
    }]).select().single();

    await _supabase.from('treatments').insert([{
        injury_id: inj.id,
        method: `【${timings.join('・')}】\n薬剤: ${meds.join(' + ')}\n保護: ${protection}\n手順: ${document.getElementById('method').value}`
    }]);

    closeModal(); 
    loadRooms();
};

// --- 8. 管理・共通機能 ---
// --- 管理画面を開く（フロア情報を最新にする） ---
async function showRoomManager() {
    const pass = prompt("管理者パスワードを入力してください(9999)");
    if (pass !== "9999") {
        alert("パスワードが違います");
        return;
    }

    // 1. 最新のフロア一覧を取得
    const { data: floorData } = await _supabase.from('floors').select('*').order('display_order');
    if (!floorData) return;

    // 2. 「部屋追加用」のフロア選択肢を生成
    const floorSelect = document.getElementById('add-room-floor-select');
    floorSelect.innerHTML = floorData.map(f => `<option value="${f.id}">${f.name}</option>`).join('');

    // 3. 「フロア名編集用」のリストを生成
    const floorEditList = document.getElementById('floor-edit-list');
    floorEditList.innerHTML = floorData.map(f => `
        <div class="manage-row" style="margin-bottom:10px;">
            <input type="text" value="${f.name}" id="floor-name-${f.id}" style="margin-bottom:0; flex:1; margin-right:10px;">
            <button class="secondary-btn" onclick="updateFloorName('${f.id}')" style="background:var(--green); font-size:0.8rem;">名称更新</button>
        </div>
    `).join('');

    // 4. 現在の部屋リストを表示
    await refreshRoomManageList();

    // モーダルを表示
    document.getElementById('room-manager-modal').classList.remove('hidden');
}

// --- フロア名を個別に更新する関数 ---
async function updateFloorName(id) {
    const newName = document.getElementById(`floor-name-${id}`).value;
    if(!newName) return;
    
    const { error } = await _supabase.from('floors').update({ name: newName }).eq('id', id);
    if (!error) {
        alert("フロア名を更新しました");
        loadFloors(); // メイン画面のタブも更新
    } else {
        alert("更新に失敗しました");
    }
}

// --- 部屋を追加する関数 ---
async function addRoom() {
    const floorId = document.getElementById('add-room-floor-select').value;
    const roomNum = document.getElementById('new-room-number').value;

    if (!roomNum) {
        alert("部屋番号を入力してください");
        return;
    }

    const { error } = await _supabase.from('rooms').insert([{
        floor_id: floorId,
        room_number: roomNum
    }]);

    if (!error) {
        alert(`${roomNum}号室を追加しました`);
        document.getElementById('new-room-number').value = "";
        refreshRoomManageList(); // 管理リストを更新
        loadRooms();            // メイン画面を更新
    } else {
        alert("追加に失敗しました。重複している可能性があります。");
    }
}

// --- 管理画面内の部屋リスト表示（フロア名付き） ---
async function refreshRoomManageList() {
    const { data: rs } = await _supabase.from('rooms').select('*, floors(name)').order('room_number');
    const list = document.getElementById('room-manage-list');
    
    list.innerHTML = `<h3>現在の部屋一覧</h3>` + (rs || []).map(r => `
        <div class="manage-row">
            <span><b>${r.room_number}</b> <small>(${r.floors?.name || '不明'})</small></span>
            <button onclick="deleteRoom('${r.id}')" class="del-btn">削除</button>
        </div>`).join('');
}

// --- 部屋を削除する関数 ---
async function deleteRoom(id) {
    if(!confirm("この部屋を削除しますか？紐づくデータがある場合は削除できません。")) return;
    const { error } = await _supabase.from('rooms').delete().eq('id', id);
    if(!error) {
        refreshRoomManageList();
        loadRooms();
    } else {
        alert("削除できませんでした（処置データが残っている可能性があります）");
    }
}

async function complete(id) {
    if(confirm("処置を完了にしますか？")) {
        await _supabase.from('injuries').update({ status: 'closed' }).eq('id', id);
        loadRooms(); closeModal();
    }
}

function listenChanges() {
    _supabase.channel('db').on('postgres_changes', { event: '*', schema: 'public', table: 'injuries' }, () => loadRooms()).subscribe();
}
function closeModal() { document.getElementById('detail-modal').classList.add('hidden'); }
function closeRoomManager() { document.getElementById('room-manager-modal').classList.add('hidden'); }
function logout() { location.reload(); }
function toggleOther(s, o) { document.getElementById(o).classList.toggle('hidden', document.getElementById(s).value !== "その他"); }
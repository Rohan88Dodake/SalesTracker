import React, {useState, useEffect, useCallback} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  StatusBar,
  Alert,
  SafeAreaView,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ─── File Types ───────────────────────────────────────────────────────────────
const FILE_TYPES = [
  {id: 'f12', name: '12 Folder File', sellPrice: 200, buyPrice: 150, color: '#f59e0b', emoji: '🗂️'},
  {id: 'f24', name: '24 Folder File', sellPrice: 250, buyPrice: 165, color: '#3b82f6', emoji: '📁'},
  {id: 'fn',  name: 'Normal File',    sellPrice: 150, buyPrice: 125, color: '#10b981', emoji: '📄'},
  
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
const todayKey = () => new Date().toISOString().split('T')[0];
const formatDate = (dateStr: string) => {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-IN', {weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'});
};
const fmt = (n: number) => '₹' + Math.abs(n).toLocaleString('en-IN');

// ─── Colors ───────────────────────────────────────────────────────────────────
const C = {
  bg: '#0f0f13', card: '#1a1a22', accent: '#f59e0b',
  green: '#10b981', red: '#ef4444', blue: '#3b82f6',
  muted: '#6b7280', border: '#2a2a35', white: '#f0f0f5',
};

// ─── Types ────────────────────────────────────────────────────────────────────
interface Stock { f12: number; f24: number; fn: number; }
interface SaleEntry {
  id: number; date: string; time: string;
  f12Sold: number; f24Sold: number; fnSold: number; note: string;
}
interface AppData {
  stock: Stock;
  sales: SaleEntry[];
  totalInvested: number;
}

const DEFAULT_DATA: AppData = {
  stock: {f12: 0, f24: 0, fn: 0},
  sales: [],
  totalInvested: 0,
};

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [tab, setTab] = useState<'dashboard' | 'addstock' | 'sell' | 'history'>('dashboard');
  const [data, setData] = useState<AppData>(DEFAULT_DATA);
  const [loading, setLoading] = useState(true);

  const [addForm, setAddForm] = useState({f12: '', f24: '', fn: ''});
  const [sellForm, setSellForm] = useState({f12: '0', f24: '0', fn: '0', note: ''});

  useEffect(() => {
    AsyncStorage.getItem('filestock_v2').then(val => {
      if (val) setData(JSON.parse(val));
    }).finally(() => setLoading(false));
  }, []);

  const persist = useCallback(async (d: AppData) => {
    await AsyncStorage.setItem('filestock_v2', JSON.stringify(d));
  }, []);

  // ── Calculations ──
  const stockValue  = data.stock.f12 * 150 + data.stock.f24 * 165 + data.stock.fn * 125;
  const totalFiles  = data.stock.f12 + data.stock.f24 + data.stock.fn;
  const allRevenue  = data.sales.reduce((sum, s) => sum + s.f12Sold * 150 + s.f24Sold * 165 + s.fnSold * 125, 0);
  const totalProfit = allRevenue - data.totalInvested;

  const todaySales   = data.sales.filter(s => s.date === todayKey());
  const todayRevenue = todaySales.reduce((sum, s) => sum + s.f12Sold * 150 + s.f24Sold * 165 + s.fnSold * 125, 0);
  const todayFiles   = todaySales.reduce((sum, s) => sum + s.f12Sold + s.f24Sold + s.fnSold, 0);

  // ── Add Stock ──
  const addStock = async () => {
    const f12 = parseInt(addForm.f12) || 0;
    const f24 = parseInt(addForm.f24) || 0;
    const fn  = parseInt(addForm.fn)  || 0;
    if (f12 === 0 && f24 === 0 && fn === 0) {
      Alert.alert('⚠️ चुकी', 'किमान एक file quantity टाका.'); return;
    }
    const invested = f12 * 150 + f24 * 135 + fn * 100;
    const updated: AppData = {
      ...data,
      stock: {f12: data.stock.f12 + f12, f24: data.stock.f24 + f24, fn: data.stock.fn + fn},
      totalInvested: data.totalInvested + invested,
    };
    setData(updated);
    await persist(updated);
    setAddForm({f12: '', f24: '', fn: ''});
    Alert.alert('✅ Stock Added!',
      `12 Folder: +${f12}\n24 Folder: +${f24}\nNormal: +${fn}\n\nInvestment: ₹${invested}`);
    setTab('dashboard');
  };

  // ── Record Sale ──
  const recordSale = async () => {
    const f12s = parseInt(sellForm.f12) || 0;
    const f24s = parseInt(sellForm.f24) || 0;
    const fns  = parseInt(sellForm.fn)  || 0;
    if (f12s === 0 && f24s === 0 && fns === 0) {
      Alert.alert('⚠️ चुकी', 'किमान एक file sell quantity टाका.'); return;
    }
    if (f12s > data.stock.f12) { Alert.alert('❌ Stock कमी', `12 Folder फक्त ${data.stock.f12} शिल्लक.`); return; }
    if (f24s > data.stock.f24) { Alert.alert('❌ Stock कमी', `24 Folder फक्त ${data.stock.f24} शिल्लक.`); return; }
    if (fns  > data.stock.fn)  { Alert.alert('❌ Stock कमी', `Normal File फक्त ${data.stock.fn} शिल्लक.`); return; }

    const entry: SaleEntry = {
      id: Date.now(), date: todayKey(),
      time: new Date().toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit'}),
      f12Sold: f12s, f24Sold: f24s, fnSold: fns, note: sellForm.note.trim(),
    };
    const updated: AppData = {
      ...data,
      stock: {f12: data.stock.f12 - f12s, f24: data.stock.f24 - f24s, fn: data.stock.fn - fns},
      sales: [entry, ...data.sales],
    };
    setData(updated);
    await persist(updated);
    setSellForm({f12: '0', f24: '0', fn: '0', note: ''});
    const revenue = f12s * 150 + f24s * 165 + fns * 125;
    Alert.alert('✅ Sale Recorded!', `Revenue: ₹${revenue}\nTotal Files: ${f12s + f24s + fns}`);
    setTab('dashboard');
  };

  // ── Delete Sale ──
  const deleteSale = (entry: SaleEntry) => {
    Alert.alert('Delete करायची?', 'Sale delete झाल्यावर stock परत येईल.', [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Delete', style: 'destructive', onPress: async () => {
        const updated: AppData = {
          ...data,
          stock: {
            f12: data.stock.f12 + entry.f12Sold,
            f24: data.stock.f24 + entry.f24Sold,
            fn:  data.stock.fn  + entry.fnSold,
          },
          sales: data.sales.filter(s => s.id !== entry.id),
        };
        setData(updated);
        await persist(updated);
      }},
    ]);
  };

  // ── Reset ──
  const resetAll = () => {
    Alert.alert('⚠️ सगळं Reset?', 'Stock, sales, investment सगळं delete होईल!', [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Reset', style: 'destructive', onPress: async () => {
        setData(DEFAULT_DATA); await persist(DEFAULT_DATA);
      }},
    ]);
  };

  if (loading) {
    return (
      <View style={{flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center'}}>
        <Text style={{color: C.accent, fontSize: 18, fontWeight: '700'}}>Loading...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      {/* ── Header ── */}
      <View style={s.header}>
        <View>
          <Text style={s.headerTitle}>📂 File<Text style={{color: C.accent}}>Stock</Text></Text>
          <Text style={s.headerSub}>पप्पांचं File Store Manager</Text>
        </View>
        <TouchableOpacity onPress={resetAll} style={s.resetBtn}>
          <Text style={{color: C.red, fontSize: 11, fontWeight: '700'}}>RESET</Text>
        </TouchableOpacity>
      </View>

      {/* ── Tabs ── */}
      <View style={s.tabs}>
        {[
          {key: 'dashboard', label: '🏠 Home'},
          {key: 'addstock',  label: '+ Stock'},
          {key: 'sell',      label: '💸 Sell'},
          {key: 'history',   label: '📋 History'},
        ].map(t => (
          <TouchableOpacity key={t.key} style={[s.tab, tab === t.key && s.tabActive]}
            onPress={() => setTab(t.key as any)}>
            <Text style={[s.tabText, tab === t.key && s.tabTextActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={s.scroll} keyboardShouldPersistTaps="handled">

        {/* ══════════ DASHBOARD ══════════ */}
        {tab === 'dashboard' && (
          <View style={s.section}>

            {/* Total Stock Value */}
            <View style={[s.card, {borderColor: C.accent + '55', borderWidth: 1.5, backgroundColor: '#1a1500'}]}>
              <Text style={s.cardLabel}>💰 एकूण Stock ची किंमत</Text>
              <Text style={[s.bigNum, {color: C.accent}]}>{fmt(stockValue)}</Text>
              <Text style={s.subText}>एकूण {totalFiles} files शिल्लक आहेत</Text>
            </View>

            {/* Per File Type */}
            <Text style={s.sectionTitle}>📦 Stock तपशील</Text>
            {FILE_TYPES.map(ft => {
              const qty = data.stock[ft.id as keyof Stock];
              const val = qty * ft.sellPrice;
              return (
                <View key={ft.id} style={[s.card, {borderLeftWidth: 4, borderLeftColor: ft.color}]}>
                  <View style={s.rowBetween}>
                    <View style={s.row}>
                      <Text style={{fontSize: 22, marginRight: 10}}>{ft.emoji}</Text>
                      <View>
                        <Text style={s.fileTypeName}>{ft.name}</Text>
                        <Text style={s.fileTypePrice}>₹{ft.sellPrice} प्रत्येक</Text>
                      </View>
                    </View>
                    <View style={{alignItems: 'flex-end'}}>
                      <Text style={[s.qtyBig, {color: ft.color}]}>{qty}</Text>
                      <Text style={s.mutedSm}>files</Text>
                    </View>
                  </View>
                  <View style={s.divider} />
                  <View style={s.rowBetween}>
                    <Text style={s.mutedSm}>Stock Value</Text>
                    <Text style={[s.boldText, {color: ft.color}]}>{fmt(val)}</Text>
                  </View>
                </View>
              );
            })}

            {/* Today */}
            <Text style={s.sectionTitle}>📅 आजची Summary</Text>
            <View style={s.grid2}>
              <View style={s.statCard}>
                <Text style={[s.statVal, {color: C.green}]}>{fmt(todayRevenue)}</Text>
                <Text style={s.statLabel}>आजचं Revenue</Text>
              </View>
              <View style={s.statCard}>
                <Text style={[s.statVal, {color: C.blue}]}>{todayFiles}</Text>
                <Text style={s.statLabel}>आज विकल्या files</Text>
              </View>
            </View>

            {/* Overall */}
            <Text style={s.sectionTitle}>📊 एकूण Summary</Text>
            <View style={s.grid2}>
              <View style={s.statCard}>
                <Text style={[s.statVal, {color: C.accent}]}>{fmt(allRevenue)}</Text>
                <Text style={s.statLabel}>Total Revenue</Text>
              </View>
              <View style={s.statCard}>
                <Text style={[s.statVal, {color: C.red}]}>{fmt(data.totalInvested)}</Text>
                <Text style={s.statLabel}>Total Investment</Text>
              </View>
              <View style={s.statCard}>
                <Text style={[s.statVal, {color: totalProfit >= 0 ? C.green : C.red}]}>
                  {totalProfit < 0 ? '-' : ''}{fmt(totalProfit)}
                </Text>
                <Text style={s.statLabel}>Total Profit</Text>
              </View>
              <View style={s.statCard}>
                <Text style={[s.statVal, {color: C.white}]}>
                  {data.sales.reduce((sum, e) => sum + e.f12Sold + e.f24Sold + e.fnSold, 0)}
                </Text>
                <Text style={s.statLabel}>Total Files Sold</Text>
              </View>
            </View>
          </View>
        )}

        {/* ══════════ ADD STOCK ══════════ */}
        {tab === 'addstock' && (
          <View style={s.section}>
            <Text style={s.pageTitle}>📦 Stock Add करा</Text>
            <Text style={s.pageSubTitle}>नवीन stock आलं की इथे add करा</Text>

            {FILE_TYPES.map(ft => (
              <View key={ft.id} style={[s.card, {borderLeftWidth: 4, borderLeftColor: ft.color}]}>
                <View style={s.rowBetween}>
                  <View style={s.row}>
                    <Text style={{fontSize: 20, marginRight: 8}}>{ft.emoji}</Text>
                    <View>
                      <Text style={s.fileTypeName}>{ft.name}</Text>
                      <Text style={s.fileTypePrice}>शिल्लक: {data.stock[ft.id as keyof Stock]} files</Text>
                    </View>
                  </View>
                  <Text style={[s.boldText, {color: ft.color}]}>₹{ft.sellPrice}</Text>
                </View>
                <Text style={[s.label, {marginTop: 12}]}>किती files add करायच्या?</Text>
                <TextInput
                  style={s.input}
                  placeholder="0"
                  placeholderTextColor={C.muted}
                  keyboardType="numeric"
                  value={addForm[ft.id as keyof typeof addForm]}
                  onChangeText={v => setAddForm({...addForm, [ft.id]: v})}
                />
                {!!addForm[ft.id as keyof typeof addForm] && (
                  <Text style={[s.mutedSm, {marginTop: 6, color: ft.color}]}>
                    Investment: ₹{(parseInt(addForm[ft.id as keyof typeof addForm] || '0') || 0) * ft.buyPrice}
                  </Text>
                )}
              </View>
            ))}

            {/* Preview */}
            {(parseInt(addForm.f12)||0)+(parseInt(addForm.f24)||0)+(parseInt(addForm.fn)||0) > 0 && (
              <View style={[s.card, {borderColor: C.accent + '55', borderWidth: 1.5, backgroundColor: '#1a1500'}]}>
                <Text style={s.cardLabel}>💰 एकूण Investment Preview</Text>
                <Text style={[s.bigNum, {color: C.accent, fontSize: 28}]}>
                  {fmt((parseInt(addForm.f12)||0)*150 + (parseInt(addForm.f24)||0)*165 + (parseInt(addForm.fn)||0)*125)}
                </Text>
                <Text style={s.mutedSm}>
                  {(parseInt(addForm.f12)||0)+(parseInt(addForm.f24)||0)+(parseInt(addForm.fn)||0)} files add होतील
                </Text>
              </View>
            )}

            <TouchableOpacity style={s.primaryBtn} onPress={addStock} activeOpacity={0.8}>
              <Text style={s.primaryBtnText}>✓ Stock Add करा</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ══════════ SELL ══════════ */}
        {tab === 'sell' && (
          <View style={s.section}>
            <Text style={s.pageTitle}>💸 Sale Record करा</Text>
            <Text style={s.pageSubTitle}>आज किती files विकल्या ते टाका</Text>

            {FILE_TYPES.map(ft => {
              const available = data.stock[ft.id as keyof Stock];
              const selling = parseInt(sellForm[ft.id as keyof typeof sellForm] as string) || 0;
              return (
                <View key={ft.id} style={[s.card, {borderLeftWidth: 4, borderLeftColor: ft.color}]}>
                  <View style={s.rowBetween}>
                    <View style={s.row}>
                      <Text style={{fontSize: 20, marginRight: 8}}>{ft.emoji}</Text>
                      <View>
                        <Text style={s.fileTypeName}>{ft.name}</Text>
                        <Text style={[s.fileTypePrice, {color: available < 5 ? C.red : C.muted}]}>
                          Stock: {available} files {available === 0 ? '❌ संपलं!' : available < 5 ? '⚠️ कमी!' : ''}
                        </Text>
                      </View>
                    </View>
                    <Text style={[s.boldText, {color: ft.color}]}>₹{ft.sellPrice}</Text>
                  </View>
                  <Text style={[s.label, {marginTop: 12}]}>किती विकल्या?</Text>
                  <View style={[s.row, {gap: 10}]}>
                    <TouchableOpacity style={s.qtyBtn}
                      onPress={() => setSellForm({...sellForm, [ft.id]: String(Math.max(0, selling - 1))})}>
                      <Text style={s.qtyBtnText}>−</Text>
                    </TouchableOpacity>
                    <TextInput
                      style={[s.input, {flex: 1, textAlign: 'center', fontSize: 22, fontWeight: '800'}]}
                      keyboardType="numeric"
                      value={sellForm[ft.id as keyof typeof sellForm] as string}
                      onChangeText={v => setSellForm({...sellForm, [ft.id]: v})}
                    />
                    <TouchableOpacity style={s.qtyBtn}
                      onPress={() => setSellForm({...sellForm, [ft.id]: String(Math.min(available, selling + 1))})}>
                      <Text style={s.qtyBtnText}>+</Text>
                    </TouchableOpacity>
                  </View>
                  {selling > 0 && (
                    <Text style={[s.mutedSm, {marginTop: 6, color: ft.color}]}>
                      Revenue: {fmt(selling * ft.sellPrice)}
                    </Text>
                  )}
                </View>
              );
            })}

            <View style={s.card}>
              <Text style={s.label}>Note (optional)</Text>
              <TextInput
                style={s.input}
                placeholder="कोणाला विकलं, कुठे विकलं..."
                placeholderTextColor={C.muted}
                value={sellForm.note}
                onChangeText={v => setSellForm({...sellForm, note: v})}
              />
            </View>

            {/* Revenue Preview */}
            {(parseInt(sellForm.f12)||0)+(parseInt(sellForm.f24)||0)+(parseInt(sellForm.fn)||0) > 0 && (
              <View style={[s.card, {borderColor: C.green + '55', borderWidth: 1.5, backgroundColor: '#0a1a12'}]}>
                <Text style={s.cardLabel}>💰 Revenue Preview</Text>
                <Text style={[s.bigNum, {color: C.green, fontSize: 28}]}>
                  {fmt((parseInt(sellForm.f12)||0)*150 + (parseInt(sellForm.f24)||0)*165 + (parseInt(sellForm.fn)||0)*125)}
                </Text>
                <Text style={s.mutedSm}>
                  {(parseInt(sellForm.f12)||0)+(parseInt(sellForm.f24)||0)+(parseInt(sellForm.fn)||0)} files विकल्या जातील
                </Text>
              </View>
            )}

            <TouchableOpacity style={[s.primaryBtn, {backgroundColor: C.green}]} onPress={recordSale} activeOpacity={0.8}>
              <Text style={s.primaryBtnText}>✓ Sale Record करा</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ══════════ HISTORY ══════════ */}
        {tab === 'history' && (
          <View style={s.section}>
            <Text style={s.pageTitle}>📋 Sale History</Text>
            <Text style={s.pageSubTitle}>आतापर्यंतच्या सगळ्या sales</Text>

            {data.sales.length === 0 ? (
              <View style={s.empty}>
                <Text style={s.emptyIcon}>📋</Text>
                <Text style={s.emptyTitle}>अजून कोणती sale नाही</Text>
                <Text style={s.emptySub}>Sell tab मधून sale record करा</Text>
              </View>
            ) : (
              data.sales.map(entry => {
                const revenue  = entry.f12Sold * 150 + entry.f24Sold * 165 + entry.fnSold * 125;
                const totalSold = entry.f12Sold + entry.f24Sold + entry.fnSold;
                return (
                  <View key={entry.id} style={s.card}>
                    <View style={s.rowBetween}>
                      <View>
                        <Text style={s.dayDate}>{formatDate(entry.date)}</Text>
                        <Text style={s.mutedSm}>{entry.time}{entry.note ? ' · ' + entry.note : ''}</Text>
                      </View>
                      <View style={{alignItems: 'flex-end'}}>
                        <Text style={[s.boldText, {color: C.green, fontSize: 17}]}>{fmt(revenue)}</Text>
                        <Text style={s.mutedSm}>{totalSold} files</Text>
                      </View>
                    </View>
                    <View style={s.divider} />
                    <View style={[s.row, {flexWrap: 'wrap', gap: 6}]}>
                      {entry.f12Sold > 0 && (
                        <View style={[s.fileBadge, {backgroundColor: '#f59e0b22'}]}>
                          <Text style={[s.fileBadgeText, {color: '#f59e0b'}]}>🗂️ 12 Folder ×{entry.f12Sold}</Text>
                        </View>
                      )}
                      {entry.f24Sold > 0 && (
                        <View style={[s.fileBadge, {backgroundColor: '#3b82f622'}]}>
                          <Text style={[s.fileBadgeText, {color: '#3b82f6'}]}>📁 24 Folder ×{entry.f24Sold}</Text>
                        </View>
                      )}
                      {entry.fnSold > 0 && (
                        <View style={[s.fileBadge, {backgroundColor: '#10b98122'}]}>
                          <Text style={[s.fileBadgeText, {color: '#10b981'}]}>📄 Normal ×{entry.fnSold}</Text>
                        </View>
                      )}
                    </View>
                    <TouchableOpacity onPress={() => deleteSale(entry)} style={[s.delBtn, {marginTop: 10}]}>
                      <Text style={{color: C.red, fontSize: 12, fontWeight: '700', textAlign: 'center'}}>🗑️ Delete Sale</Text>
                    </TouchableOpacity>
                  </View>
                );
              })
            )}
          </View>
        )}

        <View style={{height: 40}} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  safe: {flex: 1, backgroundColor: C.bg},
  scroll: {flex: 1},
  section: {padding: 14},

  header: {
    backgroundColor: C.card, paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 16 : 12, paddingBottom: 14,
    borderBottomWidth: 1, borderBottomColor: C.border,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  headerTitle: {fontSize: 22, fontWeight: '800', color: C.white, letterSpacing: -0.5},
  headerSub: {fontSize: 12, color: C.muted, marginTop: 2},
  resetBtn: {borderWidth: 1, borderColor: C.red + '55', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6},

  tabs: {flexDirection: 'row', gap: 5, paddingHorizontal: 10, paddingVertical: 10, backgroundColor: C.bg},
  tab: {flex: 1, paddingVertical: 9, borderRadius: 10, backgroundColor: C.card, alignItems: 'center'},
  tabActive: {backgroundColor: C.accent},
  tabText: {fontSize: 10, fontWeight: '600', color: C.muted},
  tabTextActive: {color: '#000', fontWeight: '800'},

  card: {backgroundColor: C.card, borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: C.border},
  cardLabel: {fontSize: 11, color: C.muted, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6},
  bigNum: {fontSize: 36, fontWeight: '800', marginBottom: 4},
  subText: {fontSize: 13, color: C.muted},

  sectionTitle: {fontSize: 12, color: C.muted, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 10, marginTop: 4},
  pageTitle: {fontSize: 20, fontWeight: '800', color: C.white, marginBottom: 4},
  pageSubTitle: {fontSize: 13, color: C.muted, marginBottom: 14},

  fileTypeName: {fontSize: 15, fontWeight: '700', color: C.white},
  fileTypePrice: {fontSize: 12, color: C.muted, marginTop: 2},
  qtyBig: {fontSize: 28, fontWeight: '800'},
  boldText: {fontWeight: '700', color: C.white, fontSize: 14},

  grid2: {flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12},
  statCard: {flex: 1, minWidth: '45%', backgroundColor: C.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: C.border},
  statVal: {fontSize: 20, fontWeight: '800', marginBottom: 2},
  statLabel: {fontSize: 11, color: C.muted, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.6},

  label: {fontSize: 11, color: C.muted, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8},
  input: {backgroundColor: '#0f0f13', borderWidth: 1.5, borderColor: C.border, borderRadius: 10, paddingHorizontal: 13, paddingVertical: 11, color: C.white, fontSize: 15},

  qtyBtn: {backgroundColor: '#0f0f13', borderWidth: 1.5, borderColor: C.border, borderRadius: 10, width: 48, height: 48, alignItems: 'center', justifyContent: 'center'},
  qtyBtnText: {color: C.white, fontSize: 22, fontWeight: '700'},

  primaryBtn: {backgroundColor: C.accent, borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 4},
  primaryBtnText: {color: '#000', fontWeight: '800', fontSize: 16},

  row: {flexDirection: 'row', alignItems: 'center'},
  rowBetween: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  divider: {height: 1, backgroundColor: C.border, marginVertical: 12},
  mutedSm: {fontSize: 12, color: C.muted},

  dayDate: {fontSize: 14, fontWeight: '700', color: C.white, marginBottom: 2},
  fileBadge: {paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20},
  fileBadgeText: {fontSize: 12, fontWeight: '700'},
  delBtn: {borderWidth: 1, borderColor: C.red + '55', borderRadius: 8, paddingVertical: 8},

  empty: {alignItems: 'center', paddingVertical: 60},
  emptyIcon: {fontSize: 48, marginBottom: 12},
  emptyTitle: {color: C.white, fontWeight: '700', fontSize: 16, marginBottom: 6},
  emptySub: {color: C.muted, fontSize: 13},
});

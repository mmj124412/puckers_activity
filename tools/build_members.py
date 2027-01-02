#!/usr/bin/env python3
"""퍽커스 회원 페이지 자료 만들기.
시트에서 읽은 값(JSON)을 받아 회원마다 따로 잠근 파일을 만든다. 열쇠는 회원 링크(?k=)에만 있고 이 저장소에는 없다.
쓰는 법: python3 tools/build_members.py <시트 값 폴더> <사이트 폴더> [--now 2026-12-31T11:00]
폴더 안 파일(모두 get_values 결과 그대로): links base members att fees oneday roster ops ledger (.json), 있으면 gear
운영진 링크도 본인 기록만 담는다. 더 보이는 것은 게스트가 누가 왔는지뿐이다 (2026-12-31 대표). 이 폴더 안 값이나 링크, 비밀번호는 저장소에 넣거나 출력하지 않는다.
"""
import sys, os, re, json, glob, hashlib, base64, datetime as dt
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
H = lambda s: hashlib.sha256(s if isinstance(s, bytes) else s.encode()).digest()
B = lambda b: base64.b64encode(b).decode()
S = lambda v: str(v if v is not None else '').strip()
ITER = 600000
NOGUEST = {5}   # 게스트 칸을 안 보여 줄 운영진의 고유 ID. 총무 (2027-01-01 대표)
def day(s):
    m = re.search(r'(\d{4})\D+(\d{1,2})\D+(\d{1,2})', S(s)); return '%s-%02d-%02d' % (m[1], int(m[2]), int(m[3])) if m else ''
num = lambda v: int(re.sub(r'[^\d-]', '', S(v)) or 0)
yes = lambda v: S(v).upper() in ('TRUE', 'O', '출석')
nm = lambda s: re.sub(r'\s+', '', re.sub(r'[(（].*?[)）]', '', S(s)))
def fname(k): return H('file|' + k).hex()[:24]
def seal(k, obj):
    p = json.dumps(obj, ensure_ascii=False, separators=(',', ':'), sort_keys=True).encode(); iv = H(b'iv|' + k.encode() + p)[:12]
    return {'iv': B(iv), 'ct': B(AESGCM(H('data|' + k)).encrypt(iv, p, None))}
# 내 장비: 시트 "장비 메모" A:I를 gear.json 으로 받으면 그것으로, 없으면 전에 만든 것을 그대로 쓴다
GT = ('스케이트', '스틱', '헬멧', '글러브', '숄더', '엘보', '팬츠', '신가드', '낭심보호대', '가방')
def gear_of(r, old, own=None):
    st, spot, memo, took, rent = S(r[2]), S(r[3]), S(r[5]), S(r[7]), S(r[8]); it = own or []
    if not it:
        for x in took.split(','):
            w = x.split()
            if w and w[0] in GT: it.append([w[0], ' '.join(w[1:])])
    if not it: it = (old or {}).get('items', [])   # 시트에 품목이 없으면 전에 적은 품목을 지킨다
    off = re.search(r'휴식 (\d{4}-\d{2})', memo); g = {'keep': int(st == '보관 중'), 'spot': spot if st == '보관 중' else '', 'rent': int(rent == '대여 중'), 'items': it if rent == '대여 중' else [], 'off': off[1] if off else ''}
    return g if g['keep'] or g['rent'] else None
def old_gear(k, out):
    try: return unseal(k, json.load(open(f'{out}/{fname(k)}.json')))['D']['members'][0].get('gear')
    except Exception: return None
def only_gear(src, site):
    """다른 자료는 그대로 두고 내 장비만 바꾼다: python3 tools/build_members.py --gear <links.json, gear.json 이 든 폴더> <사이트 폴더>. items.json({이름:[[종류,크기]]})이 있으면 품목은 그것을 쓴다."""
    rd = lambda n: json.load(open(f'{src}/{n}.json')); R = {num(r[0]): (list(r) + [''] * 9) for r in rd('gear')['values'][1:] if r and num(r[0])}; I = rd('items') if os.path.exists(f'{src}/items.json') else {}; out = f'{site}/data/m'; done = []
    for r in rd('links')['values'][1:]:
        r = list(r) + [''] * 9; m = re.search(r'[?&]k=([\w-]+)', S(r[5])); f = m and f'{out}/{fname(m[1])}.json'
        if not f or not os.path.exists(f): continue
        o = unseal(m[1], json.load(open(f))); me = o['D']['members'][0]; was = me.get('gear'); g = gear_of(R[me['id']], was, I.get(me['name'])) if me['id'] in R else None
        if g == was: continue
        if g: me['gear'] = g
        else: me.pop('gear', None)
        json.dump(seal(m[1], o), open(f, 'w')); done.append(me['id'])
    print('장비 칸을 바꾼 회원', len(done))
def unseal(k, o): return json.loads(AESGCM(H('data|' + k)).decrypt(base64.b64decode(o['iv']), base64.b64decode(o['ct']), None))

def main():
    a = sys.argv[1:]; opt = {}
    while '--now' in a:
        i = next(i for i, x in enumerate(a) if x.startswith('--')); opt[a[i][2:]] = a[i + 1]; del a[i:i + 2]
    src, site = a; rd = lambda n: json.load(open(f'{src}/{n}.json'))['values']; pad = lambda R, n: [list(r) + [''] * (n - len(r)) for r in R]
    now = dt.datetime.fromisoformat(opt['now']) if 'now' in opt else dt.datetime.utcnow() + dt.timedelta(hours=9)
    if now.hour < 5: now0 = now - dt.timedelta(days=1)   # 월요일 훈련은 밤 12시에 끝난다
    else: now0 = now
    t0 = now0.strftime('%Y-%m-%d'); ym = now.strftime('%Y-%m')
    L = [r for r in pad(rd('links')[1:], 9) if S(r[0])]; K = {}
    for r in L:
        m = re.search(r'[?&]k=([\w-]+)', S(r[5]))
        if m: K[int(num(r[0]))] = {'k': m[1], 'id': S(r[3]), 'pw': S(r[4]), 'on': S(r[6]).upper() != 'X', 'say': S(r[7])}
    out = f'{site}/data/m'; os.makedirs(out, exist_ok=True)
    base = json.loads(''.join(S(r[0]) if i else '' for i, r in enumerate(rd('base')) if r)); om = {int(k): v for k, v in base['members'].items()}
    # 회원
    M = {}
    for r in pad(rd('members')[1:], 15):
        if not num(r[0]) or S(r[9]) not in ('활동', '휴식') or not nm(r[1]): continue
        i = num(r[0]); o = om.get(i, {}); role = S(r[3]) or '정회원'; back = S(r[7])
        ph = next((f'assets/members/{i}.{e}' for e in ('webp', 'jpg') if os.path.exists(f'{site}/assets/members/{i}.{e}')), None)
        M[i] = {'id': i, 'name': nm(r[1]), 'role': role, 'back': int(back) if back.isdigit() else None, 'photo': ph, 'pos': 'G' if role == '골리' else o.get('pos') or 'F', 'months': {}, 'rest': S(r[9]) == '휴식',
                'permission': o.get('permission') or {'코치': 'coach', '총무': 'treasurer'}.get(role, 'member'), 'attTracked': o.get('attTracked', True), 'say': K.get(i, {}).get('say', '')}
        if 'virtualAttendance' in o: M[i]['virtualAttendance'] = o['virtualAttendance']
    byN = {m['name']: m for m in M.values()}
    # 회비
    for r in pad(rd('fees')[1:], 10):
        y, mo = re.search(r'\d{4}', S(r[9])), re.search(r'\d{1,2}', S(r[8])); m = M.get(num(r[6])) or byN.get(nm(r[1]))
        if not (y and mo and m): continue
        k = '%s-%02d' % (y[0], int(mo[0]))
        if k > ym: continue
        hq, add = num(r[5]), num(r[7]); ex = S(r[4]).upper() == 'N' or hq >= 99
        e = m['months'].setdefault(k, {}); e.update({'exempt': 1, 'hq': None, 'add': 0, 'purchased': None} if ex else {'hq': hq, 'add': add, 'purchased': hq + add, 'won': num(r[2])})
        if S(r[4]) == '미납': e['unpaid'] = 1
    # 출석
    D8, came = {}, {}
    for r in pad(rd('att')[1:], 4):
        d = day(r[0])
        if not d: continue
        D8.setdefault(d, 0)
        if yes(r[3]):
            D8[d] += 1; m = M.get(num(r[1])) or byN.get(nm(r[2]))
            if m and d <= t0: came.setdefault(m['id'], set()).add(d)
    af = min(D8)[:7]; af = min(af, base['attendanceFrom']); done = D8.get(t0, 0) > 0
    today = (now0 + dt.timedelta(days=1)).strftime('%Y-%m-%d') if done else t0
    for m in M.values():
        for d in sorted(came.get(m['id'], [])): m['months'].setdefault(d[:7], {}).setdefault('dates', []).append(d)
        for k, e in m['months'].items():
            if k >= af: e['used'] = len(e.setdefault('dates', []))
    ses = {}
    for d in sorted(D8):
        if d >= today or D8[d]: ses.setdefault(d[:7], []).append(d)   # 지난 날 가운데 아무도 안 온 날은 훈련이 없던 날로 본다
    nosat = {k: [d for d in v if dt.date.fromisoformat(d).weekday() != 5] for k, v in ses.items()}
    # 게스트와 원데이
    skip = {'종수A', '종수B', '박주아', '정연우'}; gv = [{'date': g['date'], 'names': [n for n in g['names'] if n not in skip and n not in byN]} for g in base['guestVisits']]
    for r in pad(rd('roster')[1:], 4):
        d = day(r[0])
        if not d: continue
        N = [n for n in re.split(r'\s+', S(r[2])) if n and not re.match(r'^ㅇ+$', n) and n not in byN and n not in skip]
        gv = [g for g in gv if g['date'] != d]
        if N and d < today: gv.append({'date': d, 'names': N})
    ex = [e for e in base['experiences'] if e['name'] not in skip]; last = max(e['date'] for e in ex); new = 0
    for r in pad(rd('oneday')[1:], 17):
        d, n = day(r[0]), nm(r[1])
        if last < d < today and n and n not in byN and n not in skip: ex.append({'date': d, 'name': n, 'free': int(bool(re.search('지인|리뷰|코치|님', S(r[1]))))}); new += 1
    near = lambda a, b: a == b or (len(a) == len(b) > 2 and sum(x != y for x, y in zip(a, b)) == 1)   # 명단과 신청서의 한 글자 오타는 같은 사람
    G = {}
    for e in ex: G.setdefault(e['date'], []).append([nm(e['name']), 1])
    for g in gv:
        for n in g['names']:
            if not any(near(nm(n), nm(x[0])) for x in G.get(g['date'], [])): G.setdefault(g['date'], []).append([n, 0])
    guests = [{'date': d, 'names': G[d]} for d in sorted(G, reverse=True)]
    # 운영 요약과 연회비
    ops = {S(r[0]): [S(x) for x in r[1:]] for r in rd('ops') if r}
    led = [r for r in pad(rd('ledger')[1:], 8) if day(r[0]) and S(r[4])]; Y = {}
    for r in led: y = Y.setdefault(S(r[1]), {'in': 0, 'out': 0}); y['in' if S(r[5]) == '입금' else 'out'] += abs(num(r[4]))
    lb = [r for r in led if S(r[7])][-1]
    meta = {**base['meta'], 'today': today, 'currentMonth': ym, 'rangeStart': '2025-07', 'rangeEnd': ym, 'attendanceFrom': af, 'memberCount': len([m for m in M.values() if not m['rest']])}
    fin = {'finance': {'balance': num(lb[7]), 'yearTotals': Y, 'capturedAt': ops['갱신시각'][0]}}
    keep, auth, miss = {'asof.json'}, [], []
    GR = {num(r[0]): (list(r) + [''] * 9) for r in rd('gear')[1:] if r and num(r[0])} if os.path.exists(f'{src}/gear.json') else None
    for i, m in M.items():
        q = K.get(i)
        if not q: miss.append(m['name']); continue
        if not q['on']: continue
        boss = m['permission'] != 'member' and i not in NOGUEST; me = {**m, 'permission': 'member'}; og = old_gear(q['k'], out); g = og if GR is None else gear_of(GR[i], og) if i in GR else None
        if g: me['gear'] = g
        if boss: me['guestList'] = 1
        D = {'meta': meta, 'games': [], 'sessionDates': nosat, 'rosterSheetDates': [], 'guestVisits': [], 'guestDataMonths': [], 'experiences': [], 'guests': guests if boss else [], 'members': [me]}
        fn = fname(q['k']) + '.json'; keep.add(fn); json.dump(seal(q['k'], {'me': i, 'D': D, 'ADMIN': fin}), open(f'{out}/{fn}', 'w'))
        if q['id'] and q['pw']:
            sa = H(f"salt|{q['k']}|{q['id']}|{q['pw']}"); dk = hashlib.pbkdf2_hmac('sha256', q['pw'].encode(), sa[:16], ITER)
            auth.append({'idHash': H(re.sub(r'\s+', '', q['id'])).hex(), 'salt': B(sa[:16]), 'iv': B(sa[16:28]), 'ct': B(AESGCM(dk).encrypt(sa[16:28], q['k'].encode(), None)), 'iterations': ITER})
    for p in glob.glob(f'{out}/*.json'):
        if os.path.basename(p) not in keep: os.remove(p)
    auth.sort(key=lambda e: e['idHash']); json.dump({'version': 2, 'iterations': ITER, 'entries': auth}, open(f'{site}/data/member_auth.json', 'w'))
    json.dump({'at': now.strftime('%Y-%m-%dT%H:%M')}, open(f'{out}/asof.json', 'w'))
    print(json.dumps({'members': len(M), 'files': len(keep) - 1, 'login': len(auth), 'noLink': miss, 'today': today, 'month': ym, 'balance': num(lb[7]), 'years': Y, 'newOneday': new, 'guestDays': len(guests)}, ensure_ascii=False))
def newrow(i, name, back=''):
    """새 회원 한 줄: 시트 '퍽커스 회원 링크' 맨 아래에 붙인다. python3 tools/build_members.py --newrow 103 홍길동 7"""
    import secrets
    al = 'abcdefghjkmnpqrstuvwxyz23456789'; name = nm(name); back = back if back.isdigit() else ''
    print(json.dumps([int(i), name, back, name + (back or '0'), ''.join(secrets.choice(al) for _ in range(8)), 'https://mmj124412.github.io/puckers_activity/member.html?k=' + secrets.token_urlsafe(18), 'O', '', ''], ensure_ascii=False))
if __name__ == '__main__': newrow(*sys.argv[2:]) if sys.argv[1:2] == ['--newrow'] else only_gear(*sys.argv[2:]) if sys.argv[1:2] == ['--gear'] else main()

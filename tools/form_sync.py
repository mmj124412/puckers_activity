#!/usr/bin/env python3
"""구글 신청서(원데이, 유니폼)를 읽기만 해서 홈페이지 자료를 맞춘다.
- preview2/data/oneday_slots.json : 원데이 날짜와 남은 자리. 신청서에서 사라진 지난 날짜는 '마감' 칸을 위해 최근 7일 것만 남긴다.
- preview2/data/uniform_numbers.json : 남은 등번호
읽은 값이 이상하면 고치지 않고 멈춘다. 쓰는 법: python3 tools/form_sync.py"""
import re, json, subprocess, datetime as dt
D = 'preview2/data/'; NOW = dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=9)
def form(i):
    h = subprocess.run(['curl', '-sL', '-m', '40', f'https://docs.google.com/forms/d/e/{i}/viewform'], capture_output=True, text=True).stdout
    return {x[4][0][0]: [str(o[0]).strip() for o in x[4][0][1] or []] for x in json.loads(re.search(r'FB_PUBLIC_LOAD_DATA_ = (.*?);\s*</script>', h, re.S)[1])[1][1] if x[4]}
def save(f, o): json.dump(o, open(D + f, 'w'), ensure_ascii=False, indent=2)
def oneday():
    O = form('1FAIpQLSc-lM4wLgmUQFJ8mlzdsbyD6O77GgShFb_1Q9HvRH3px7huxV')[2056066631]; J = json.load(open(D + 'oneday_slots.json')); S, note = [], ''
    for o in O:
        m = re.match(r'(\d{1,2})/(\d{1,2})\((.)\)\s*(?:<\s*(\d+)\s*명)?', o)
        if not m: note = note or (re.search(r'\d+월 일정은[^>]*', o) or [''])[0]; continue
        y = NOW.year + (int(m[1]) < NOW.month - 6) - (int(m[1]) > NOW.month + 6); d = dt.date(y, int(m[1]), int(m[2]))
        assert '월화수목금토일'[d.weekday()] == m[3], o
        S.append({'date': d.isoformat(), 'label': f'{m[1]}/{m[2]}({m[3]})', 'remaining': int(m[4] or 0)})
    assert S, O
    t = NOW.date(); have = {s['date'] for s in S}; old = [s for s in J['slots'] if s['date'] not in have and (t - dt.timedelta(days=7)).isoformat() <= s['date'] < t.isoformat()]
    new = sorted(old + S, key=lambda s: s['date'])
    if new == J['slots'] and note == J.get('formNotice', ''): return print('원데이: 그대로', len(S))
    J.update(slots=new, formNotice=note, updatedAt=t.isoformat(), checkedAt=NOW.strftime('%Y-%m-%dT%H:%M+09:00')); save('oneday_slots.json', J); print('원데이: 바뀜', [(s['label'], s['remaining']) for s in S])
def numbers():
    n = [int(x) for x in form('1FAIpQLSc_p87b-MiDjylxDq6RhiXOCYSXeH1NNv36gt9jGsz_XYXyTA')[424267562] if re.fullmatch(r'\d{1,2}', x)]; assert 20 <= len(n) <= 100, n
    J = json.load(open(D + 'uniform_numbers.json'))
    if J['numbers'] == n: return print('등번호: 그대로', len(n))
    print('등번호: 바뀜, 없어진', sorted(set(J['numbers']) - set(n)), '새로', sorted(set(n) - set(J['numbers']))); J.update(numbers=n, checkedAt=NOW.strftime('%Y-%m-%d')); save('uniform_numbers.json', J)
if __name__ == '__main__': oneday(); numbers()

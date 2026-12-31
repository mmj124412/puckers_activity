#!/usr/bin/env python3
"""구글 유니폼 주문지에 남아 있는 등번호를 읽어 preview2/data/uniform_numbers.json 을 고친다.
주문지는 읽기만 한다. 번호가 20개보다 적게 읽히면 고치지 않고 멈춘다."""
import re, json, datetime as dt, subprocess
U = 'https://docs.google.com/forms/d/e/1FAIpQLSc_p87b-MiDjylxDq6RhiXOCYSXeH1NNv36gt9jGsz_XYXyTA/viewform'
P = 'preview2/data/uniform_numbers.json'
h = subprocess.run(['curl', '-sL', '-m', '30', U], capture_output=True, text=True).stdout
d = json.loads(re.search(r'FB_PUBLIC_LOAD_DATA_ = (.*?);\s*</script>', h, re.S)[1])
q = next(x for x in d[1][1] if x[4] and x[4][0][0] == 424267562)
n = [int(o[0]) for o in q[4][0][1] if re.fullmatch(r'\d{1,2}', str(o[0]).strip())]
assert 20 <= len(n) <= 100, n
old = json.load(open(P))
if old['numbers'] == n: print('그대로', len(n))
else:
    print('바뀜: 없어진 번호', sorted(set(old['numbers']) - set(n)), '새 번호', sorted(set(n) - set(old['numbers'])))
    old.update(numbers=n, checkedAt=(dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=9)).strftime('%Y-%m-%d'))
    json.dump(old, open(P, 'w'), ensure_ascii=False)

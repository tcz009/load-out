"""Fresh skin for a head, painted by where each point is and nothing carried over from the raw picture. For build.py ("skin" in person.json).
Colours in the settings are as seen in a picture, 0 to 255. No shadows are painted: the game's light makes them."""
import math, numpy as np
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
def paint(S, C, lin, line, raw, col, at, nor, rough, ao, inside, front, plain=None):
    """raw: the raw picture, which only tells skin from hair. inside: 1 where the sewn-in face is."""
    X, Y, Z = at[..., 0], at[..., 1], at[..., 2]; have = np.abs(at).sum(-1) > 1e-6; lum = raw @ np.array([.2126, .7152, .0722])
    w = np.maximum(inside, (lum > S.get('hair', .13)) & (raw[..., 0] > raw[..., 2] * 1.1)) * 1. * have
    if 'fade' in S: w = np.maximum(inside, ss(*S['fade'], lum) * (raw[..., 0] > raw[..., 2] * 1.1)) * have # hair clipped short that fades into skin: from hair to skin by how bright it is, with no line between
    if 'green' in S: low = (Z < .70) | ((np.abs(X) > .112) & (Y > 0)); w = np.maximum(w, have * low * (lum > .12) * (raw[..., 1] < raw[..., 0] * S['green'])) * ((Z > .53) | (np.abs(X) < .1)) # fair hair: skin is brighter, and in the nose, mouth and ears redder
    sure = have & (((np.abs(X) < np.where((Z > .735) & (Z < .8), .12, .106)) & (Y < -.05) & (Z > .6) & (Z < .82)) | ((np.abs(X) < .085) & (Y < np.where(Z > .54, .0, .05)) & (Z > .475) & (Z < .6))) & S.get('sure', True); w = np.maximum(w, sure); inside = np.maximum(inside, sure) # the old brows and any odd dot on the neck are skin too
    for lo, up in S.get('also', []): w = np.maximum(w, have * (Y < -.02) * np.all((at > np.array(lo)) & (at < np.array(up)), axis=-1)) # skin whatever its raw colour: where moulded brows were ironed away for new ones (browPiece)
    for lo, up in S.get('under', []): w = np.maximum(w, have * (raw[..., 0] > raw[..., 2] * 1.1) * np.all((at > np.array(lo)) & (at < np.array(up)), axis=-1)) # the same at the side and back, where only cloth is not skin: the shade under an ear is not hair
    for _ in range(3): # stray dots go, and the hairline is soft
        w = w * .4 + .15 * (np.roll(w, 1, 0) + np.roll(w, -1, 0) + np.roll(w, 1, 1) + np.roll(w, -1, 1)); w = np.maximum(w, inside)
    c = np.ones(col.shape) * lin(S['base']); facing = (Y < -.03) & have; blob = lambda x, z, r, k=1.: np.exp(-((X - x) ** 2 + ((Z - z) * k) ** 2) / r ** 2) * facing
    def over(m, to, much): nonlocal c; m = (m * much)[..., None]; c = c * (1 - m) + lin(to) * m
    for q in S['warm']:
        for s in ((1, -1) if q['at'][0] else (1,)): over(blob(q['at'][0] * s, q['at'][1], q['r'], q.get('flat', 1)), q['to'], q['much'])
    over(have * ss(*S.get('earFrom', (.108, .125)), np.abs(X)) * ss(-.075, -.03, Y) * (Z > .6), S['ear'][0], S['ear'][1])
    for s in (1, -1): x, z, r = S['nostril']; over(blob(x * s, z, r, S.get('nostrilFlat', 1.5)), S.get('nostrilTo', [52, 22, 16]), S.get('nostrilMuch', .75))
    rng = np.random.default_rng(S.get('seed', 5))
    for f in S['freckles']:
        for _ in range(f['n']):
            a, q = rng.uniform(0, 6.28), f['r'] * math.sqrt(rng.uniform()); p = front(f['at'][0] + math.cos(a) * q, f['at'][1] + math.sin(a) * q * f.get('flat', .6)); size = rng.uniform(*S.get('dot', (.0009, .0019)))
            over(1 - ss(size * .4, size * 1.35, np.linalg.norm(at - np.array(p), axis=-1)), S['freckle'], rng.uniform(*S.get('strength', (.35, .65))))
    q = S['lips']; ml, hl = (C['mouth']['to'] + C['mouth']['from']) / 2, (C['mouth']['to'] - C['mouth']['from']) / 2; u = np.clip(np.abs(X - ml) / (hl * q['wide']), 0, 1); gap = Z - line(X); soft = .0011
    up = q['up'] * (1 - u ** 1.9) ** .9 * (1 - .13 * np.exp(-(u / .13) ** 2)); dn = q['down'] * (1 - u ** 2.1) ** .8; on = (u < 1) * facing
    over((1 - ss(up - soft, up + soft, gap)) * (gap >= 0) * on, q['top'], .95); over((1 - ss(dn - soft, dn + soft, -gap)) * (gap < 0) * on, q['low'], .95)
    over(np.exp(-((gap + q['down'] * .45) / .004) ** 2) * (1 - u ** 2) * on, q['shine'], .35)
    # `plain`: bumps of the ironed shape, faded out beside the ear, where the bake catches the ear.
    w = w[..., None]; col[:] = col * (1 - w) + c * w; nor[:] = nor * (1 - w) + (np.array([.5, .5, 1]) if plain is None else np.array([.5, .5, 1]) + (plain - np.array([.5, .5, 1])) * ss(-.02, -.045, Y)[..., None]) * w; ao[:] = ao * (1 - w) + np.where((np.abs(X) > .112)[..., None], .5 + .5 * ao, 1.) * w
    lips = ((gap < up) & (-gap < dn) & on)[..., None] * 1.; rough[:] = rough * (1 - w) + (S.get('rough', .56) * (1 - lips) + .4 * lips) * w
    return float(w.mean())

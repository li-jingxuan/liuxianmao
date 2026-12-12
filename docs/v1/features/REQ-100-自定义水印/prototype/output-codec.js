/* PNG 密度使用项目 png-resolution.ts；ZIP 复用 fflate 0.8.3。
MIT License

Copyright (c) 2026 Arjun Barrett

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.*/
;(() => {
  var S = Uint8Array,
    E = Uint16Array,
    hr = Int32Array,
    ur = new S([
      0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5,
      5, 5, 5, 0, 0, 0, 0
    ]),
    lr = new S([
      0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10,
      11, 11, 12, 12, 13, 13, 0, 0
    ]),
    yr = new S([
      16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15
    ]),
    Mr = function (r, t) {
      for (var e = new E(31), n = 0; n < 31; ++n) e[n] = t += 1 << r[n - 1]
      for (var a = new hr(e[30]), n = 1; n < 30; ++n)
        for (var i = e[n]; i < e[n + 1]; ++i) a[i] = ((i - e[n]) << 5) | n
      return { b: e, r: a }
    },
    Sr = Mr(ur, 2),
    qr = Sr.b,
    ar = Sr.r
  ;((qr[28] = 258), (ar[258] = 28))
  var Dr = Mr(lr, 0),
    br = Dr.b,
    wr = Dr.r,
    or = new E(32768)
  for (c = 0; c < 32768; ++c)
    ((k = ((c & 43690) >> 1) | ((c & 21845) << 1)),
      (k = ((k & 52428) >> 2) | ((k & 13107) << 2)),
      (k = ((k & 61680) >> 4) | ((k & 3855) << 4)),
      (or[c] = (((k & 65280) >> 8) | ((k & 255) << 8)) >> 1))
  var k,
    c,
    X = function (r, t, e) {
      for (var n = r.length, a = 0, i = new E(t); a < n; ++a)
        r[a] && ++i[r[a] - 1]
      var s = new E(t)
      for (a = 1; a < t; ++a) s[a] = (s[a - 1] + i[a - 1]) << 1
      var f
      if (e) {
        f = new E(1 << t)
        var l = 15 - t
        for (a = 0; a < n; ++a)
          if (r[a])
            for (
              var h = (a << 4) | r[a],
                o = t - r[a],
                u = s[r[a] - 1]++ << o,
                g = u | ((1 << o) - 1);
              u <= g;
              ++u
            )
              f[or[u] >> l] = h
      } else
        for (f = new E(n), a = 0; a < n; ++a)
          r[a] && (f[a] = or[s[r[a] - 1]++] >> (15 - r[a]))
      return f
    },
    $ = new S(288)
  for (c = 0; c < 144; ++c) $[c] = 8
  var c
  for (c = 144; c < 256; ++c) $[c] = 9
  var c
  for (c = 256; c < 280; ++c) $[c] = 7
  var c
  for (c = 280; c < 288; ++c) $[c] = 8
  var c,
    b = new S(32)
  for (c = 0; c < 32; ++c) b[c] = 5
  var c,
    Rr = X($, 9, 0)
  var dr = X(b, 5, 0)
  var Cr = function (r) {
      return ((r + 7) / 8) | 0
    },
    Ir = function (r, t, e) {
      return (
        (t == null || t < 0) && (t = 0),
        (e == null || e > r.length) && (e = r.length),
        new S(r.subarray(t, e))
      )
    }
  var kr = [
      'unexpected EOF',
      'invalid block type',
      'invalid length/literal',
      'invalid distance',
      'stream finished',
      'no stream handler',
      ,
      'no callback',
      'invalid UTF-8 data',
      'extra field too long',
      'date not in range 1980-2099',
      'filename too long',
      'stream finishing',
      'invalid zip data'
    ],
    _ = function (r, t, e) {
      var n = new Error(t || kr[r])
      if (
        ((n.code = r),
        Error.captureStackTrace && Error.captureStackTrace(n, _),
        !e)
      )
        throw n
      return n
    }
  var L = function (r, t, e) {
      e <<= t & 7
      var n = (t / 8) | 0
      ;((r[n] |= e), (r[n + 1] |= e >> 8))
    },
    K = function (r, t, e) {
      e <<= t & 7
      var n = (t / 8) | 0
      ;((r[n] |= e), (r[n + 1] |= e >> 8), (r[n + 2] |= e >> 16))
    },
    ir = function (r, t) {
      for (var e = [], n = 0; n < r.length; ++n)
        r[n] && e.push({ s: n, f: r[n] })
      var a = e.length,
        i = e.slice()
      if (!a) return { t: Tr, l: 0 }
      if (a == 1) {
        var s = new S(e[0].s + 1)
        return ((s[e[0].s] = 1), { t: s, l: 1 })
      }
      ;(e.sort(function (C, I) {
        return C.f - I.f
      }),
        e.push({ s: -1, f: 25001 }))
      var f = e[0],
        l = e[1],
        h = 0,
        o = 1,
        u = 2
      for (e[0] = { s: -1, f: f.f + l.f, l: f, r: l }; o != a - 1; )
        ((f = e[e[h].f < e[u].f ? h++ : u++]),
          (l = e[h != o && e[h].f < e[u].f ? h++ : u++]),
          (e[o++] = { s: -1, f: f.f + l.f, l: f, r: l }))
      for (var g = i[0].s, n = 1; n < a; ++n) i[n].s > g && (g = i[n].s)
      var y = new E(g + 1),
        m = sr(e[o - 1], y, 0)
      if (m > t) {
        var n = 0,
          w = 0,
          D = m - t,
          N = 1 << D
        for (
          i.sort(function (I, x) {
            return y[x.s] - y[I.s] || I.f - x.f
          });
          n < a;
          ++n
        ) {
          var B = i[n].s
          if (y[B] > t) ((w += N - (1 << (m - y[B]))), (y[B] = t))
          else break
        }
        for (w >>= D; w > 0; ) {
          var O = i[n].s
          y[O] < t ? (w -= 1 << (t - y[O]++ - 1)) : ++n
        }
        for (; n >= 0 && w; --n) {
          var z = i[n].s
          y[z] == t && (--y[z], ++w)
        }
        m = t
      }
      return { t: new S(y), l: m }
    },
    sr = function (r, t, e) {
      return r.s == -1
        ? Math.max(sr(r.l, t, e + 1), sr(r.r, t, e + 1))
        : (t[r.s] = e)
    },
    mr = function (r) {
      for (var t = r.length; t && !r[--t]; );
      for (
        var e = new E(++t),
          n = 0,
          a = r[0],
          i = 1,
          s = function (l) {
            e[n++] = l
          },
          f = 1;
        f <= t;
        ++f
      )
        if (r[f] == a && f != t) ++i
        else {
          if (!a && i > 2) {
            for (; i > 138; i -= 138) s(32754)
            i > 2 &&
              (s(i > 10 ? ((i - 11) << 5) | 28690 : ((i - 3) << 5) | 12305),
              (i = 0))
          } else if (i > 3) {
            for (s(a), --i; i > 6; i -= 6) s(8304)
            i > 2 && (s(((i - 3) << 5) | 8208), (i = 0))
          }
          for (; i--; ) s(a)
          ;((i = 1), (a = r[f]))
        }
      return { c: e.subarray(0, n), n: t }
    },
    Q = function (r, t) {
      for (var e = 0, n = 0; n < t.length; ++n) e += r[n] * t[n]
      return e
    },
    Fr = function (r, t, e) {
      var n = e.length,
        a = Cr(t + 2)
      ;((r[a] = n & 255),
        (r[a + 1] = n >> 8),
        (r[a + 2] = r[a] ^ 255),
        (r[a + 3] = r[a + 1] ^ 255))
      for (var i = 0; i < n; ++i) r[a + i + 4] = e[i]
      return (a + 4 + n) * 8
    },
    xr = function (r, t, e, n, a, i, s, f, l, h, o) {
      ;(L(t, o++, e), ++a[256])
      for (
        var u = ir(a, 15),
          g = u.t,
          y = u.l,
          m = ir(i, 15),
          w = m.t,
          D = m.l,
          N = mr(g),
          B = N.c,
          O = N.n,
          z = mr(w),
          C = z.c,
          I = z.n,
          x = new E(19),
          p = 0;
        p < B.length;
        ++p
      )
        ++x[B[p] & 31]
      for (var p = 0; p < C.length; ++p) ++x[C[p] & 31]
      for (
        var v = ir(x, 7), F = v.t, V = v.l, T = 19;
        T > 4 && !F[yr[T - 1]];
        --T
      );
      var Y = (h + 5) << 3,
        G = Q(a, $) + Q(i, b) + s,
        P =
          Q(a, g) +
          Q(i, w) +
          s +
          14 +
          3 * T +
          Q(x, F) +
          2 * x[16] +
          3 * x[17] +
          7 * x[18]
      if (l >= 0 && Y <= G && Y <= P) return Fr(t, o, r.subarray(l, l + h))
      var q, A, Z, H
      if ((L(t, o, 1 + (P < G)), (o += 2), P < G)) {
        ;((q = X(g, y, 0)), (A = g), (Z = X(w, D, 0)), (H = w))
        var rr = X(F, V, 0)
        ;(L(t, o, O - 257), L(t, o + 5, I - 1), L(t, o + 10, T - 4), (o += 14))
        for (var p = 0; p < T; ++p) L(t, o + 3 * p, F[yr[p]])
        o += 3 * T
        for (var R = [B, C], J = 0; J < 2; ++J)
          for (var W = R[J], p = 0; p < W.length; ++p) {
            var d = W[p] & 31
            ;(L(t, o, rr[d]),
              (o += F[d]),
              d > 15 && (L(t, o, (W[p] >> 5) & 127), (o += W[p] >> 12)))
          }
      } else ((q = Rr), (A = $), (Z = dr), (H = b))
      for (var p = 0; p < f; ++p) {
        var M = n[p]
        if (M > 255) {
          var d = (M >> 18) & 31
          ;(K(t, o, q[d + 257]),
            (o += A[d + 257]),
            d > 7 && (L(t, o, (M >> 23) & 31), (o += ur[d])))
          var j = M & 31
          ;(K(t, o, Z[j]),
            (o += H[j]),
            j > 3 && (K(t, o, (M >> 5) & 8191), (o += lr[j])))
        } else (K(t, o, q[M]), (o += A[M]))
      }
      return (K(t, o, q[256]), o + A[256])
    },
    Lr = new hr([
      65540, 131080, 131088, 131104, 262176, 1048704, 1048832, 2114560, 2117632
    ]),
    Tr = new S(0),
    Hr = function (r, t, e, n, a, i) {
      var s = i.z || r.length,
        f = new S(n + s + 5 * (1 + Math.ceil(s / 7e3)) + a),
        l = f.subarray(n, f.length - a),
        h = i.l,
        o = (i.r || 0) & 7
      if (t) {
        o && (l[0] = i.r >> 3)
        for (
          var u = Lr[t - 1],
            g = u >> 13,
            y = u & 8191,
            m = (1 << e) - 1,
            w = i.p || new E(32768),
            D = i.h || new E(m + 1),
            N = Math.ceil(e / 3),
            B = 2 * N,
            O = function (er) {
              return (r[er] ^ (r[er + 1] << N) ^ (r[er + 2] << B)) & m
            },
            z = new hr(25e3),
            C = new E(288),
            I = new E(32),
            x = 0,
            p = 0,
            v = i.i || 0,
            F = 0,
            V = i.w || 0,
            T = 0;
          v + 2 < s;
          ++v
        ) {
          var Y = O(v),
            G = v & 32767,
            P = D[Y]
          if (((w[G] = P), (D[Y] = G), V <= v)) {
            var q = s - v
            if ((x > 7e3 || F > 24576) && (q > 423 || !h)) {
              ;((o = xr(r, l, 0, z, C, I, p, F, T, v - T, o)),
                (F = x = p = 0),
                (T = v))
              for (var A = 0; A < 286; ++A) C[A] = 0
              for (var A = 0; A < 30; ++A) I[A] = 0
            }
            var Z = 2,
              H = 0,
              rr = y,
              R = (G - P) & 32767
            if (q > 2 && Y == O(v - R))
              for (
                var J = Math.min(g, q) - 1,
                  W = Math.min(32767, v),
                  d = Math.min(258, q);
                R <= W && --rr && G != P;
              ) {
                if (r[v + Z] == r[v + Z - R]) {
                  for (var M = 0; M < d && r[v + M] == r[v + M - R]; ++M);
                  if (M > Z) {
                    if (((Z = M), (H = R), M > J)) break
                    for (
                      var j = Math.min(R, M - 2), vr = 0, A = 0;
                      A < j;
                      ++A
                    ) {
                      var tr = (v - R + A) & 32767,
                        Or = w[tr],
                        cr = (tr - Or) & 32767
                      cr > vr && ((vr = cr), (P = tr))
                    }
                  }
                }
                ;((G = P), (P = w[G]), (R += (G - P) & 32767))
              }
            if (H) {
              z[F++] = 268435456 | (ar[Z] << 18) | wr[H]
              var pr = ar[Z] & 31,
                gr = wr[H] & 31
              ;((p += ur[pr] + lr[gr]),
                ++C[257 + pr],
                ++I[gr],
                (V = v + Z),
                ++x)
            } else ((z[F++] = r[v]), ++C[r[v]])
          }
        }
        for (v = Math.max(v, V); v < s; ++v) ((z[F++] = r[v]), ++C[r[v]])
        ;((o = xr(r, l, h, z, C, I, p, F, T, v - T, o)),
          h ||
            ((i.r = (o & 7) | (l[(o / 8) | 0] << 3)),
            (o -= 7),
            (i.h = D),
            (i.p = w),
            (i.i = v),
            (i.w = V)))
      } else {
        for (var v = i.w || 0; v < s + h; v += 65535) {
          var nr = v + 65535
          ;(nr >= s && ((l[(o / 8) | 0] = h), (nr = s)),
            (o = Fr(l, o + 1, r.subarray(v, nr))))
        }
        i.i = s
      }
      return Ir(f, 0, n + Cr(o) + a)
    },
    $r = (function () {
      for (var r = new Int32Array(256), t = 0; t < 256; ++t) {
        for (var e = t, n = 9; --n; ) e = (e & 1 && -306674912) ^ (e >>> 1)
        r[t] = e
      }
      return r
    })(),
    Vr = function () {
      var r = -1
      return {
        p: function (t) {
          for (var e = r, n = 0; n < t.length; ++n)
            e = $r[(e & 255) ^ t[n]] ^ (e >>> 8)
          r = e
        },
        d: function () {
          return ~r
        }
      }
    }
  var Yr = function (r, t, e, n, a) {
      if (!a && ((a = { l: 1 }), t.dictionary)) {
        var i = t.dictionary.subarray(-32768),
          s = new S(i.length + r.length)
        ;(s.set(i), s.set(r, i.length), (r = s), (a.w = i.length))
      }
      return Hr(
        r,
        t.level == null ? 6 : t.level,
        t.mem == null
          ? a.l
            ? Math.ceil(Math.max(8, Math.min(13, Math.log(r.length))) * 1.5)
            : 20
          : 12 + t.mem,
        e,
        n,
        a
      )
    },
    Er = function (r, t) {
      var e = {}
      for (var n in r) e[n] = r[n]
      for (var n in t) e[n] = t[n]
      return e
    }
  var U = function (r, t, e) {
    for (; e; ++t) ((r[t] = e), (e >>>= 8))
  }
  function Wr(r, t) {
    return Yr(r, t || {}, 0, 0)
  }
  var Br = function (r, t, e, n) {
      for (var a in r) {
        var i = r[a],
          s = t + a,
          f = n
        ;(Array.isArray(i) && ((f = Er(n, i[1])), (i = i[0])),
          ArrayBuffer.isView(i)
            ? (e[s] = [i, f])
            : ((e[(s += '/')] = [new S(0), f]), Br(i, s, e, n)))
      }
    },
    zr = typeof TextEncoder < 'u' && new TextEncoder(),
    jr = typeof TextDecoder < 'u' && new TextDecoder(),
    Jr = 0
  try {
    ;(jr.decode(Tr, { stream: !0 }), (Jr = 1))
  } catch {}
  function Ar(r, t) {
    if (t) {
      for (var e = new S(r.length), n = 0; n < r.length; ++n)
        e[n] = r.charCodeAt(n)
      return e
    }
    if (zr) return zr.encode(r)
    for (
      var a = r.length,
        i = new S(r.length + (r.length >> 1)),
        s = 0,
        f = function (o) {
          i[s++] = o
        },
        n = 0;
      n < a;
      ++n
    ) {
      if (s + 5 > i.length) {
        var l = new S(s + 8 + ((a - n) << 1))
        ;(l.set(i), (i = l))
      }
      var h = r.charCodeAt(n)
      h < 128 || t
        ? f(h)
        : h < 2048
          ? (f(192 | (h >> 6)), f(128 | (h & 63)))
          : h > 55295 && h < 57344
            ? ((h = (65536 + (h & 1047552)) | (r.charCodeAt(++n) & 1023)),
              f(240 | (h >> 18)),
              f(128 | ((h >> 12) & 63)),
              f(128 | ((h >> 6) & 63)),
              f(128 | (h & 63)))
            : (f(224 | (h >> 12)), f(128 | ((h >> 6) & 63)), f(128 | (h & 63)))
    }
    return Ir(i, 0, s)
  }
  var fr = function (r) {
      var t = 0
      if (r)
        for (var e in r) {
          var n = r[e].length
          ;(n > 65535 && _(9), (t += n + 4))
        }
      return t
    },
    Ur = function (r, t, e, n, a, i, s, f) {
      var l = n.length,
        h = e.extra,
        o = f && f.length,
        u = fr(h)
      ;(U(r, t, s != null ? 33639248 : 67324752),
        (t += 4),
        s != null && ((r[t++] = 20), (r[t++] = e.os)),
        (r[t] = 20),
        (t += 2),
        (r[t++] = (e.flag << 1) | (i < 0 && 8)),
        (r[t++] = a && 8),
        (r[t++] = e.compression & 255),
        (r[t++] = e.compression >> 8))
      var g = new Date(e.mtime == null ? Date.now() : e.mtime),
        y = g.getFullYear() - 1980
      if (
        ((y < 0 || y > 119) && _(10),
        U(
          r,
          t,
          (y << 25) |
            ((g.getMonth() + 1) << 21) |
            (g.getDate() << 16) |
            (g.getHours() << 11) |
            (g.getMinutes() << 5) |
            (g.getSeconds() >> 1)
        ),
        (t += 4),
        i != -1 &&
          (U(r, t, e.crc),
          U(r, t + 4, i < 0 ? -i - 2 : i),
          U(r, t + 8, e.size)),
        U(r, t + 12, l),
        U(r, t + 14, u),
        (t += 16),
        s != null &&
          (U(r, t, o), U(r, t + 6, e.attrs), U(r, t + 10, s), (t += 14)),
        r.set(n, t),
        (t += l),
        u)
      )
        for (var m in h) {
          var w = h[m],
            D = w.length
          ;(U(r, t, +m), U(r, t + 2, D), r.set(w, t + 4), (t += 4 + D))
        }
      return (o && (r.set(f, t), (t += o)), t)
    },
    Kr = function (r, t, e, n, a) {
      ;(U(r, t, 101010256),
        U(r, t + 8, e),
        U(r, t + 10, e),
        U(r, t + 12, n),
        U(r, t + 16, a))
    }
  function Gr(r, t) {
    t || (t = {})
    var e = {},
      n = []
    Br(r, '', e, t)
    var a = 0,
      i = 0
    for (var s in e) {
      var f = e[s],
        l = f[0],
        h = f[1],
        o = h.level == 0 ? 0 : 8,
        u = Ar(s),
        g = u.length,
        y = h.comment,
        m = y && Ar(y),
        w = m && m.length,
        D = fr(h.extra)
      g > 65535 && _(11)
      var N = o ? Wr(l, h) : l,
        B = N.length,
        O = Vr()
      ;(O.p(l),
        n.push(
          Er(h, {
            size: l.length,
            crc: O.d(),
            c: N,
            f: u,
            m,
            u: g != s.length || (m && y.length != w),
            o: a,
            compression: o
          })
        ),
        (a += 30 + g + D + B),
        (i += 76 + 2 * (g + D) + (w || 0) + B))
    }
    for (var z = new S(i + 22), C = a, I = i - a, x = 0; x < n.length; ++x) {
      var u = n[x]
      Ur(z, u.o, u, u.f, u.u, u.c.length)
      var p = 30 + u.f.length + fr(u.extra)
      ;(z.set(u.c, u.o + p),
        Ur(z, a, u, u.f, u.u, u.c.length, u.o, u.m),
        (a += 16 + p + (u.m ? u.m.length : 0)))
    }
    return (Kr(z, a, n.length, I, C), z)
  }
  var Pr = [137, 80, 78, 71, 13, 10, 26, 10],
    Qr = Uint32Array.from({ length: 256 }, (r, t) => {
      let e = t
      for (let n = 0; n < 8; n++) e = e & 1 ? 3988292384 ^ (e >>> 1) : e >>> 1
      return e >>> 0
    }),
    Zr = (r) => {
      let t = 4294967295
      for (let e of r) t = Qr[(t ^ e) & 255] ^ (t >>> 8)
      return (t ^ 4294967295) >>> 0
    },
    Xr = (r) => {
      if (!Pr.every((a, i) => r[i] === a))
        throw new Error('\u65E0\u6548 PNG \u6587\u4EF6')
      let t = new DataView(r.buffer, r.byteOffset, r.byteLength),
        e = [],
        n = 8
      for (; n < r.length; ) {
        if (n + 12 > r.length)
          throw new Error('PNG \u6570\u636E\u5757\u622A\u65AD')
        let a = t.getUint32(n),
          i = n + 12 + a
        if (i > r.length) throw new Error('PNG \u6570\u636E\u5757\u8D8A\u754C')
        let s = String.fromCharCode(...r.subarray(n + 4, n + 8))
        if (Zr(r.subarray(n + 4, i - 4)) !== t.getUint32(i - 4))
          throw new Error('PNG \u6821\u9A8C\u5931\u8D25')
        if (
          (e.push({
            type: s,
            data: r.subarray(n + 8, i - 4),
            raw: r.subarray(n, i)
          }),
          (n = i),
          s === 'IEND')
        )
          break
      }
      if (
        n !== r.length ||
        e[0]?.type !== 'IHDR' ||
        e[0].data.length !== 13 ||
        e.at(-1)?.type !== 'IEND' ||
        !e.some((a) => a.type === 'IDAT')
      )
        throw new Error('PNG \u7ED3\u6784\u4E0D\u5B8C\u6574')
      return e
    },
    Nr = (r, t = 300) => {
      if (!Number.isFinite(t) || t <= 0 || t / 0.0254 > 4294967295)
        throw new RangeError('\u56FE\u7247 DPI \u65E0\u6548')
      let e = Xr(r).filter((o) => o.type !== 'pHYs'),
        n = new Uint8Array(21),
        a = new DataView(n.buffer)
      ;(a.setUint32(0, 9), n.set([112, 72, 89, 115], 4))
      let i = Math.round(t / 0.0254)
      ;(a.setUint32(8, i),
        a.setUint32(12, i),
        (n[16] = 1),
        a.setUint32(17, Zr(n.subarray(4, 17))))
      let s = [Uint8Array.from(Pr)],
        f = !1
      for (let o of e)
        (o.type === 'IDAT' && !f && (s.push(n), (f = !0)), s.push(o.raw))
      let l = new Uint8Array(s.reduce((o, u) => o + u.length, 0)),
        h = 0
      for (let o of s) (l.set(o, h), (h += o.length))
      return l
    }
  window.scoreFiles = { png: Nr, zip: (r) => Gr(r, { level: 0 }) }
})()

var roomHelpTooltip = (() => {
  var aA = Object.create
  var $c = Object.defineProperty
  var iA = Object.getOwnPropertyDescriptor
  var lA = Object.getOwnPropertyNames
  var sA = Object.getPrototypeOf,
    cA = Object.prototype.hasOwnProperty
  var wn = (e, t) => () => (
      t || e((t = { exports: {} }).exports, t),
      t.exports
    ),
    uA = (e, t) => {
      for (var n in t) $c(e, n, { get: t[n], enumerable: !0 })
    },
    K0 = (e, t, n, r) => {
      if ((t && typeof t == 'object') || typeof t == 'function')
        for (let o of lA(t))
          !cA.call(e, o) &&
            o !== n &&
            $c(e, o, {
              get: () => t[o],
              enumerable: !(r = iA(t, o)) || r.enumerable
            })
      return e
    }
  var T = (e, t, n) => (
      (n = e != null ? aA(sA(e)) : {}),
      K0(
        t || !e || !e.__esModule
          ? $c(n, 'default', { value: e, enumerable: !0 })
          : n,
        e
      )
    ),
    fA = (e) => K0($c({}, '__esModule', { value: !0 }), e)
  var a1 = wn((j) => {
    'use strict'
    /**
     * @license React
     * react.production.js
     *
     * Copyright (c) Meta Platforms, Inc. and affiliates.
     *
     * This source code is licensed under the MIT license found in the
     * LICENSE file in the root directory of this source tree.
     */ var Od = Symbol.for('react.transitional.element'),
      mA = Symbol.for('react.portal'),
      dA = Symbol.for('react.fragment'),
      pA = Symbol.for('react.strict_mode'),
      hA = Symbol.for('react.profiler'),
      gA = Symbol.for('react.consumer'),
      yA = Symbol.for('react.context'),
      vA = Symbol.for('react.forward_ref'),
      bA = Symbol.for('react.suspense'),
      SA = Symbol.for('react.memo'),
      J0 = Symbol.for('react.lazy'),
      xA = Symbol.for('react.activity'),
      Q0 = Symbol.iterator
    function EA(e) {
      return e === null || typeof e != 'object'
        ? null
        : ((e = (Q0 && e[Q0]) || e['@@iterator']),
          typeof e == 'function' ? e : null)
    }
    var e1 = {
        isMounted: function () {
          return !1
        },
        enqueueForceUpdate: function () {},
        enqueueReplaceState: function () {},
        enqueueSetState: function () {}
      },
      t1 = Object.assign,
      n1 = {}
    function bi(e, t, n) {
      ;((this.props = e),
        (this.context = t),
        (this.refs = n1),
        (this.updater = n || e1))
    }
    bi.prototype.isReactComponent = {}
    bi.prototype.setState = function (e, t) {
      if (typeof e != 'object' && typeof e != 'function' && e != null)
        throw Error(
          'takes an object of state variables to update or a function which returns an object of state variables.'
        )
      this.updater.enqueueSetState(this, e, t, 'setState')
    }
    bi.prototype.forceUpdate = function (e) {
      this.updater.enqueueForceUpdate(this, e, 'forceUpdate')
    }
    function r1() {}
    r1.prototype = bi.prototype
    function Md(e, t, n) {
      ;((this.props = e),
        (this.context = t),
        (this.refs = n1),
        (this.updater = n || e1))
    }
    var _d = (Md.prototype = new r1())
    _d.constructor = Md
    t1(_d, bi.prototype)
    _d.isPureReactComponent = !0
    var Z0 = Array.isArray
    function Ad() {}
    var Re = { H: null, A: null, T: null, S: null },
      o1 = Object.prototype.hasOwnProperty
    function wd(e, t, n) {
      var r = n.ref
      return {
        $$typeof: Od,
        type: e,
        key: t,
        ref: r !== void 0 ? r : null,
        props: n
      }
    }
    function CA(e, t) {
      return wd(e.type, t, e.props)
    }
    function Nd(e) {
      return typeof e == 'object' && e !== null && e.$$typeof === Od
    }
    function RA(e) {
      var t = { '=': '=0', ':': '=2' }
      return (
        '$' +
        e.replace(/[=:]/g, function (n) {
          return t[n]
        })
      )
    }
    var W0 = /\/+/g
    function Td(e, t) {
      return typeof e == 'object' && e !== null && e.key != null
        ? RA('' + e.key)
        : t.toString(36)
    }
    function TA(e) {
      switch (e.status) {
        case 'fulfilled':
          return e.value
        case 'rejected':
          throw e.reason
        default:
          switch (
            (typeof e.status == 'string'
              ? e.then(Ad, Ad)
              : ((e.status = 'pending'),
                e.then(
                  function (t) {
                    e.status === 'pending' &&
                      ((e.status = 'fulfilled'), (e.value = t))
                  },
                  function (t) {
                    e.status === 'pending' &&
                      ((e.status = 'rejected'), (e.reason = t))
                  }
                )),
            e.status)
          ) {
            case 'fulfilled':
              return e.value
            case 'rejected':
              throw e.reason
          }
      }
      throw e
    }
    function vi(e, t, n, r, o) {
      var a = typeof e
      ;(a === 'undefined' || a === 'boolean') && (e = null)
      var i = !1
      if (e === null) i = !0
      else
        switch (a) {
          case 'bigint':
          case 'string':
          case 'number':
            i = !0
            break
          case 'object':
            switch (e.$$typeof) {
              case Od:
              case mA:
                i = !0
                break
              case J0:
                return ((i = e._init), vi(i(e._payload), t, n, r, o))
            }
        }
      if (i)
        return (
          (o = o(e)),
          (i = r === '' ? '.' + Td(e, 0) : r),
          Z0(o)
            ? ((n = ''),
              i != null && (n = i.replace(W0, '$&/') + '/'),
              vi(o, t, n, '', function (c) {
                return c
              }))
            : o != null &&
              (Nd(o) &&
                (o = CA(
                  o,
                  n +
                    (o.key == null || (e && e.key === o.key)
                      ? ''
                      : ('' + o.key).replace(W0, '$&/') + '/') +
                    i
                )),
              t.push(o)),
          1
        )
      i = 0
      var l = r === '' ? '.' : r + ':'
      if (Z0(e))
        for (var s = 0; s < e.length; s++)
          ((r = e[s]), (a = l + Td(r, s)), (i += vi(r, t, n, a, o)))
      else if (((s = EA(e)), typeof s == 'function'))
        for (e = s.call(e), s = 0; !(r = e.next()).done; )
          ((r = r.value), (a = l + Td(r, s++)), (i += vi(r, t, n, a, o)))
      else if (a === 'object') {
        if (typeof e.then == 'function') return vi(TA(e), t, n, r, o)
        throw (
          (t = String(e)),
          Error(
            'Objects are not valid as a React child (found: ' +
              (t === '[object Object]'
                ? 'object with keys {' + Object.keys(e).join(', ') + '}'
                : t) +
              '). If you meant to render a collection of children, use an array instead.'
          )
        )
      }
      return i
    }
    function Pc(e, t, n) {
      if (e == null) return e
      var r = [],
        o = 0
      return (
        vi(e, r, '', '', function (a) {
          return t.call(n, a, o++)
        }),
        r
      )
    }
    function AA(e) {
      if (e._status === -1) {
        var t = e._result
        ;((t = t()),
          t.then(
            function (n) {
              ;(e._status === 0 || e._status === -1) &&
                ((e._status = 1), (e._result = n))
            },
            function (n) {
              ;(e._status === 0 || e._status === -1) &&
                ((e._status = 2), (e._result = n))
            }
          ),
          e._status === -1 && ((e._status = 0), (e._result = t)))
      }
      if (e._status === 1) return e._result.default
      throw e._result
    }
    var I0 =
        typeof reportError == 'function'
          ? reportError
          : function (e) {
              if (
                typeof window == 'object' &&
                typeof window.ErrorEvent == 'function'
              ) {
                var t = new window.ErrorEvent('error', {
                  bubbles: !0,
                  cancelable: !0,
                  message:
                    typeof e == 'object' &&
                    e !== null &&
                    typeof e.message == 'string'
                      ? String(e.message)
                      : String(e),
                  error: e
                })
                if (!window.dispatchEvent(t)) return
              } else if (
                typeof process == 'object' &&
                typeof process.emit == 'function'
              ) {
                process.emit('uncaughtException', e)
                return
              }
              console.error(e)
            },
      OA = {
        map: Pc,
        forEach: function (e, t, n) {
          Pc(
            e,
            function () {
              t.apply(this, arguments)
            },
            n
          )
        },
        count: function (e) {
          var t = 0
          return (
            Pc(e, function () {
              t++
            }),
            t
          )
        },
        toArray: function (e) {
          return (
            Pc(e, function (t) {
              return t
            }) || []
          )
        },
        only: function (e) {
          if (!Nd(e))
            throw Error(
              'React.Children.only expected to receive a single React element child.'
            )
          return e
        }
      }
    j.Activity = xA
    j.Children = OA
    j.Component = bi
    j.Fragment = dA
    j.Profiler = hA
    j.PureComponent = Md
    j.StrictMode = pA
    j.Suspense = bA
    j.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = Re
    j.__COMPILER_RUNTIME = {
      __proto__: null,
      c: function (e) {
        return Re.H.useMemoCache(e)
      }
    }
    j.cache = function (e) {
      return function () {
        return e.apply(null, arguments)
      }
    }
    j.cacheSignal = function () {
      return null
    }
    j.cloneElement = function (e, t, n) {
      if (e == null)
        throw Error(
          'The argument must be a React element, but you passed ' + e + '.'
        )
      var r = t1({}, e.props),
        o = e.key
      if (t != null)
        for (a in (t.key !== void 0 && (o = '' + t.key), t))
          !o1.call(t, a) ||
            a === 'key' ||
            a === '__self' ||
            a === '__source' ||
            (a === 'ref' && t.ref === void 0) ||
            (r[a] = t[a])
      var a = arguments.length - 2
      if (a === 1) r.children = n
      else if (1 < a) {
        for (var i = Array(a), l = 0; l < a; l++) i[l] = arguments[l + 2]
        r.children = i
      }
      return wd(e.type, o, r)
    }
    j.createContext = function (e) {
      return (
        (e = {
          $$typeof: yA,
          _currentValue: e,
          _currentValue2: e,
          _threadCount: 0,
          Provider: null,
          Consumer: null
        }),
        (e.Provider = e),
        (e.Consumer = { $$typeof: gA, _context: e }),
        e
      )
    }
    j.createElement = function (e, t, n) {
      var r,
        o = {},
        a = null
      if (t != null)
        for (r in (t.key !== void 0 && (a = '' + t.key), t))
          o1.call(t, r) &&
            r !== 'key' &&
            r !== '__self' &&
            r !== '__source' &&
            (o[r] = t[r])
      var i = arguments.length - 2
      if (i === 1) o.children = n
      else if (1 < i) {
        for (var l = Array(i), s = 0; s < i; s++) l[s] = arguments[s + 2]
        o.children = l
      }
      if (e && e.defaultProps)
        for (r in ((i = e.defaultProps), i)) o[r] === void 0 && (o[r] = i[r])
      return wd(e, a, o)
    }
    j.createRef = function () {
      return { current: null }
    }
    j.forwardRef = function (e) {
      return { $$typeof: vA, render: e }
    }
    j.isValidElement = Nd
    j.lazy = function (e) {
      return { $$typeof: J0, _payload: { _status: -1, _result: e }, _init: AA }
    }
    j.memo = function (e, t) {
      return { $$typeof: SA, type: e, compare: t === void 0 ? null : t }
    }
    j.startTransition = function (e) {
      var t = Re.T,
        n = {}
      Re.T = n
      try {
        var r = e(),
          o = Re.S
        ;(o !== null && o(n, r),
          typeof r == 'object' &&
            r !== null &&
            typeof r.then == 'function' &&
            r.then(Ad, I0))
      } catch (a) {
        I0(a)
      } finally {
        ;(t !== null && n.types !== null && (t.types = n.types), (Re.T = t))
      }
    }
    j.unstable_useCacheRefresh = function () {
      return Re.H.useCacheRefresh()
    }
    j.use = function (e) {
      return Re.H.use(e)
    }
    j.useActionState = function (e, t, n) {
      return Re.H.useActionState(e, t, n)
    }
    j.useCallback = function (e, t) {
      return Re.H.useCallback(e, t)
    }
    j.useContext = function (e) {
      return Re.H.useContext(e)
    }
    j.useDebugValue = function () {}
    j.useDeferredValue = function (e, t) {
      return Re.H.useDeferredValue(e, t)
    }
    j.useEffect = function (e, t) {
      return Re.H.useEffect(e, t)
    }
    j.useEffectEvent = function (e) {
      return Re.H.useEffectEvent(e)
    }
    j.useId = function () {
      return Re.H.useId()
    }
    j.useImperativeHandle = function (e, t, n) {
      return Re.H.useImperativeHandle(e, t, n)
    }
    j.useInsertionEffect = function (e, t) {
      return Re.H.useInsertionEffect(e, t)
    }
    j.useLayoutEffect = function (e, t) {
      return Re.H.useLayoutEffect(e, t)
    }
    j.useMemo = function (e, t) {
      return Re.H.useMemo(e, t)
    }
    j.useOptimistic = function (e, t) {
      return Re.H.useOptimistic(e, t)
    }
    j.useReducer = function (e, t, n) {
      return Re.H.useReducer(e, t, n)
    }
    j.useRef = function (e) {
      return Re.H.useRef(e)
    }
    j.useState = function (e) {
      return Re.H.useState(e)
    }
    j.useSyncExternalStore = function (e, t, n) {
      return Re.H.useSyncExternalStore(e, t, n)
    }
    j.useTransition = function () {
      return Re.H.useTransition()
    }
    j.version = '19.2.7'
  })
  var O = wn((_5, i1) => {
    'use strict'
    i1.exports = a1()
  })
  var g1 = wn((Me) => {
    'use strict'
    /**
     * @license React
     * scheduler.production.js
     *
     * Copyright (c) Meta Platforms, Inc. and affiliates.
     *
     * This source code is licensed under the MIT license found in the
     * LICENSE file in the root directory of this source tree.
     */ function Hd(e, t) {
      var n = e.length
      e.push(t)
      e: for (; 0 < n; ) {
        var r = (n - 1) >>> 1,
          o = e[r]
        if (0 < qc(o, t)) ((e[r] = t), (e[n] = o), (n = r))
        else break e
      }
    }
    function vr(e) {
      return e.length === 0 ? null : e[0]
    }
    function Fc(e) {
      if (e.length === 0) return null
      var t = e[0],
        n = e.pop()
      if (n !== t) {
        e[0] = n
        e: for (var r = 0, o = e.length, a = o >>> 1; r < a; ) {
          var i = 2 * (r + 1) - 1,
            l = e[i],
            s = i + 1,
            c = e[s]
          if (0 > qc(l, n))
            s < o && 0 > qc(c, l)
              ? ((e[r] = c), (e[s] = n), (r = s))
              : ((e[r] = l), (e[i] = n), (r = i))
          else if (s < o && 0 > qc(c, n)) ((e[r] = c), (e[s] = n), (r = s))
          else break e
        }
      }
      return t
    }
    function qc(e, t) {
      var n = e.sortIndex - t.sortIndex
      return n !== 0 ? n : e.id - t.id
    }
    Me.unstable_now = void 0
    typeof performance == 'object' && typeof performance.now == 'function'
      ? ((l1 = performance),
        (Me.unstable_now = function () {
          return l1.now()
        }))
      : ((zd = Date),
        (s1 = zd.now()),
        (Me.unstable_now = function () {
          return zd.now() - s1
        }))
    var l1,
      zd,
      s1,
      Br = [],
      To = [],
      MA = 1,
      Nn = null,
      Lt = 3,
      Vd = !1,
      Gl = !1,
      Kl = !1,
      Ud = !1,
      f1 = typeof setTimeout == 'function' ? setTimeout : null,
      m1 = typeof clearTimeout == 'function' ? clearTimeout : null,
      c1 = typeof setImmediate < 'u' ? setImmediate : null
    function kc(e) {
      for (var t = vr(To); t !== null; ) {
        if (t.callback === null) Fc(To)
        else if (t.startTime <= e)
          (Fc(To), (t.sortIndex = t.expirationTime), Hd(Br, t))
        else break
        t = vr(To)
      }
    }
    function Bd(e) {
      if (((Kl = !1), kc(e), !Gl))
        if (vr(Br) !== null) ((Gl = !0), xi || ((xi = !0), Si()))
        else {
          var t = vr(To)
          t !== null && jd(Bd, t.startTime - e)
        }
    }
    var xi = !1,
      Ql = -1,
      d1 = 5,
      p1 = -1
    function h1() {
      return Ud ? !0 : !(Me.unstable_now() - p1 < d1)
    }
    function Dd() {
      if (((Ud = !1), xi)) {
        var e = Me.unstable_now()
        p1 = e
        var t = !0
        try {
          e: {
            ;((Gl = !1), Kl && ((Kl = !1), m1(Ql), (Ql = -1)), (Vd = !0))
            var n = Lt
            try {
              t: {
                for (
                  kc(e), Nn = vr(Br);
                  Nn !== null && !(Nn.expirationTime > e && h1());
                ) {
                  var r = Nn.callback
                  if (typeof r == 'function') {
                    ;((Nn.callback = null), (Lt = Nn.priorityLevel))
                    var o = r(Nn.expirationTime <= e)
                    if (((e = Me.unstable_now()), typeof o == 'function')) {
                      ;((Nn.callback = o), kc(e), (t = !0))
                      break t
                    }
                    ;(Nn === vr(Br) && Fc(Br), kc(e))
                  } else Fc(Br)
                  Nn = vr(Br)
                }
                if (Nn !== null) t = !0
                else {
                  var a = vr(To)
                  ;(a !== null && jd(Bd, a.startTime - e), (t = !1))
                }
              }
              break e
            } finally {
              ;((Nn = null), (Lt = n), (Vd = !1))
            }
            t = void 0
          }
        } finally {
          t ? Si() : (xi = !1)
        }
      }
    }
    var Si
    typeof c1 == 'function'
      ? (Si = function () {
          c1(Dd)
        })
      : typeof MessageChannel < 'u'
        ? ((Ld = new MessageChannel()),
          (u1 = Ld.port2),
          (Ld.port1.onmessage = Dd),
          (Si = function () {
            u1.postMessage(null)
          }))
        : (Si = function () {
            f1(Dd, 0)
          })
    var Ld, u1
    function jd(e, t) {
      Ql = f1(function () {
        e(Me.unstable_now())
      }, t)
    }
    Me.unstable_IdlePriority = 5
    Me.unstable_ImmediatePriority = 1
    Me.unstable_LowPriority = 4
    Me.unstable_NormalPriority = 3
    Me.unstable_Profiling = null
    Me.unstable_UserBlockingPriority = 2
    Me.unstable_cancelCallback = function (e) {
      e.callback = null
    }
    Me.unstable_forceFrameRate = function (e) {
      0 > e || 125 < e
        ? console.error(
            'forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported'
          )
        : (d1 = 0 < e ? Math.floor(1e3 / e) : 5)
    }
    Me.unstable_getCurrentPriorityLevel = function () {
      return Lt
    }
    Me.unstable_next = function (e) {
      switch (Lt) {
        case 1:
        case 2:
        case 3:
          var t = 3
          break
        default:
          t = Lt
      }
      var n = Lt
      Lt = t
      try {
        return e()
      } finally {
        Lt = n
      }
    }
    Me.unstable_requestPaint = function () {
      Ud = !0
    }
    Me.unstable_runWithPriority = function (e, t) {
      switch (e) {
        case 1:
        case 2:
        case 3:
        case 4:
        case 5:
          break
        default:
          e = 3
      }
      var n = Lt
      Lt = e
      try {
        return t()
      } finally {
        Lt = n
      }
    }
    Me.unstable_scheduleCallback = function (e, t, n) {
      var r = Me.unstable_now()
      switch (
        (typeof n == 'object' && n !== null
          ? ((n = n.delay), (n = typeof n == 'number' && 0 < n ? r + n : r))
          : (n = r),
        e)
      ) {
        case 1:
          var o = -1
          break
        case 2:
          o = 250
          break
        case 5:
          o = 1073741823
          break
        case 4:
          o = 1e4
          break
        default:
          o = 5e3
      }
      return (
        (o = n + o),
        (e = {
          id: MA++,
          callback: t,
          priorityLevel: e,
          startTime: n,
          expirationTime: o,
          sortIndex: -1
        }),
        n > r
          ? ((e.sortIndex = n),
            Hd(To, e),
            vr(Br) === null &&
              e === vr(To) &&
              (Kl ? (m1(Ql), (Ql = -1)) : (Kl = !0), jd(Bd, n - r)))
          : ((e.sortIndex = o),
            Hd(Br, e),
            Gl || Vd || ((Gl = !0), xi || ((xi = !0), Si()))),
        e
      )
    }
    Me.unstable_shouldYield = h1
    Me.unstable_wrapCallback = function (e) {
      var t = Lt
      return function () {
        var n = Lt
        Lt = t
        try {
          return e.apply(this, arguments)
        } finally {
          Lt = n
        }
      }
    }
  })
  var v1 = wn((N5, y1) => {
    'use strict'
    y1.exports = g1()
  })
  var S1 = wn(($t) => {
    'use strict'
    /**
     * @license React
     * react-dom.production.js
     *
     * Copyright (c) Meta Platforms, Inc. and affiliates.
     *
     * This source code is licensed under the MIT license found in the
     * LICENSE file in the root directory of this source tree.
     */ var _A = O()
    function b1(e) {
      var t = 'https://react.dev/errors/' + e
      if (1 < arguments.length) {
        t += '?args[]=' + encodeURIComponent(arguments[1])
        for (var n = 2; n < arguments.length; n++)
          t += '&args[]=' + encodeURIComponent(arguments[n])
      }
      return (
        'Minified React error #' +
        e +
        '; visit ' +
        t +
        ' for the full message or use the non-minified dev environment for full errors and additional helpful warnings.'
      )
    }
    function Ao() {}
    var jt = {
        d: {
          f: Ao,
          r: function () {
            throw Error(b1(522))
          },
          D: Ao,
          C: Ao,
          L: Ao,
          m: Ao,
          X: Ao,
          S: Ao,
          M: Ao
        },
        p: 0,
        findDOMNode: null
      },
      wA = Symbol.for('react.portal')
    function NA(e, t, n) {
      var r =
        3 < arguments.length && arguments[3] !== void 0 ? arguments[3] : null
      return {
        $$typeof: wA,
        key: r == null ? null : '' + r,
        children: e,
        containerInfo: t,
        implementation: n
      }
    }
    var Zl = _A.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE
    function Xc(e, t) {
      if (e === 'font') return ''
      if (typeof t == 'string') return t === 'use-credentials' ? t : ''
    }
    $t.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = jt
    $t.createPortal = function (e, t) {
      var n =
        2 < arguments.length && arguments[2] !== void 0 ? arguments[2] : null
      if (!t || (t.nodeType !== 1 && t.nodeType !== 9 && t.nodeType !== 11))
        throw Error(b1(299))
      return NA(e, t, null, n)
    }
    $t.flushSync = function (e) {
      var t = Zl.T,
        n = jt.p
      try {
        if (((Zl.T = null), (jt.p = 2), e)) return e()
      } finally {
        ;((Zl.T = t), (jt.p = n), jt.d.f())
      }
    }
    $t.preconnect = function (e, t) {
      typeof e == 'string' &&
        (t
          ? ((t = t.crossOrigin),
            (t =
              typeof t == 'string'
                ? t === 'use-credentials'
                  ? t
                  : ''
                : void 0))
          : (t = null),
        jt.d.C(e, t))
    }
    $t.prefetchDNS = function (e) {
      typeof e == 'string' && jt.d.D(e)
    }
    $t.preinit = function (e, t) {
      if (typeof e == 'string' && t && typeof t.as == 'string') {
        var n = t.as,
          r = Xc(n, t.crossOrigin),
          o = typeof t.integrity == 'string' ? t.integrity : void 0,
          a = typeof t.fetchPriority == 'string' ? t.fetchPriority : void 0
        n === 'style'
          ? jt.d.S(e, typeof t.precedence == 'string' ? t.precedence : void 0, {
              crossOrigin: r,
              integrity: o,
              fetchPriority: a
            })
          : n === 'script' &&
            jt.d.X(e, {
              crossOrigin: r,
              integrity: o,
              fetchPriority: a,
              nonce: typeof t.nonce == 'string' ? t.nonce : void 0
            })
      }
    }
    $t.preinitModule = function (e, t) {
      if (typeof e == 'string')
        if (typeof t == 'object' && t !== null) {
          if (t.as == null || t.as === 'script') {
            var n = Xc(t.as, t.crossOrigin)
            jt.d.M(e, {
              crossOrigin: n,
              integrity: typeof t.integrity == 'string' ? t.integrity : void 0,
              nonce: typeof t.nonce == 'string' ? t.nonce : void 0
            })
          }
        } else t == null && jt.d.M(e)
    }
    $t.preload = function (e, t) {
      if (
        typeof e == 'string' &&
        typeof t == 'object' &&
        t !== null &&
        typeof t.as == 'string'
      ) {
        var n = t.as,
          r = Xc(n, t.crossOrigin)
        jt.d.L(e, n, {
          crossOrigin: r,
          integrity: typeof t.integrity == 'string' ? t.integrity : void 0,
          nonce: typeof t.nonce == 'string' ? t.nonce : void 0,
          type: typeof t.type == 'string' ? t.type : void 0,
          fetchPriority:
            typeof t.fetchPriority == 'string' ? t.fetchPriority : void 0,
          referrerPolicy:
            typeof t.referrerPolicy == 'string' ? t.referrerPolicy : void 0,
          imageSrcSet:
            typeof t.imageSrcSet == 'string' ? t.imageSrcSet : void 0,
          imageSizes: typeof t.imageSizes == 'string' ? t.imageSizes : void 0,
          media: typeof t.media == 'string' ? t.media : void 0
        })
      }
    }
    $t.preloadModule = function (e, t) {
      if (typeof e == 'string')
        if (t) {
          var n = Xc(t.as, t.crossOrigin)
          jt.d.m(e, {
            as: typeof t.as == 'string' && t.as !== 'script' ? t.as : void 0,
            crossOrigin: n,
            integrity: typeof t.integrity == 'string' ? t.integrity : void 0
          })
        } else jt.d.m(e)
    }
    $t.requestFormReset = function (e) {
      jt.d.r(e)
    }
    $t.unstable_batchedUpdates = function (e, t) {
      return e(t)
    }
    $t.useFormState = function (e, t, n) {
      return Zl.H.useFormState(e, t, n)
    }
    $t.useFormStatus = function () {
      return Zl.H.useHostTransitionStatus()
    }
    $t.version = '19.2.7'
  })
  var Wl = wn((D5, E1) => {
    'use strict'
    function x1() {
      if (
        !(
          typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ > 'u' ||
          typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE != 'function'
        )
      )
        try {
          __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(x1)
        } catch (e) {
          console.error(e)
        }
    }
    ;(x1(), (E1.exports = S1()))
  })
  var Lx = wn((yf) => {
    'use strict'
    /**
     * @license React
     * react-dom-client.production.js
     *
     * Copyright (c) Meta Platforms, Inc. and affiliates.
     *
     * This source code is licensed under the MIT license found in the
     * LICENSE file in the root directory of this source tree.
     */ var lt = v1(),
      Kv = O(),
      zA = Wl()
    function A(e) {
      var t = 'https://react.dev/errors/' + e
      if (1 < arguments.length) {
        t += '?args[]=' + encodeURIComponent(arguments[1])
        for (var n = 2; n < arguments.length; n++)
          t += '&args[]=' + encodeURIComponent(arguments[n])
      }
      return (
        'Minified React error #' +
        e +
        '; visit ' +
        t +
        ' for the full message or use the non-minified dev environment for full errors and additional helpful warnings.'
      )
    }
    function Qv(e) {
      return !(
        !e ||
        (e.nodeType !== 1 && e.nodeType !== 9 && e.nodeType !== 11)
      )
    }
    function Us(e) {
      var t = e,
        n = e
      if (e.alternate) for (; t.return; ) t = t.return
      else {
        e = t
        do ((t = e), (t.flags & 4098) !== 0 && (n = t.return), (e = t.return))
        while (e)
      }
      return t.tag === 3 ? n : null
    }
    function Zv(e) {
      if (e.tag === 13) {
        var t = e.memoizedState
        if (
          (t === null &&
            ((e = e.alternate), e !== null && (t = e.memoizedState)),
          t !== null)
        )
          return t.dehydrated
      }
      return null
    }
    function Wv(e) {
      if (e.tag === 31) {
        var t = e.memoizedState
        if (
          (t === null &&
            ((e = e.alternate), e !== null && (t = e.memoizedState)),
          t !== null)
        )
          return t.dehydrated
      }
      return null
    }
    function C1(e) {
      if (Us(e) !== e) throw Error(A(188))
    }
    function DA(e) {
      var t = e.alternate
      if (!t) {
        if (((t = Us(e)), t === null)) throw Error(A(188))
        return t !== e ? null : e
      }
      for (var n = e, r = t; ; ) {
        var o = n.return
        if (o === null) break
        var a = o.alternate
        if (a === null) {
          if (((r = o.return), r !== null)) {
            n = r
            continue
          }
          break
        }
        if (o.child === a.child) {
          for (a = o.child; a; ) {
            if (a === n) return (C1(o), e)
            if (a === r) return (C1(o), t)
            a = a.sibling
          }
          throw Error(A(188))
        }
        if (n.return !== r.return) ((n = o), (r = a))
        else {
          for (var i = !1, l = o.child; l; ) {
            if (l === n) {
              ;((i = !0), (n = o), (r = a))
              break
            }
            if (l === r) {
              ;((i = !0), (r = o), (n = a))
              break
            }
            l = l.sibling
          }
          if (!i) {
            for (l = a.child; l; ) {
              if (l === n) {
                ;((i = !0), (n = a), (r = o))
                break
              }
              if (l === r) {
                ;((i = !0), (r = a), (n = o))
                break
              }
              l = l.sibling
            }
            if (!i) throw Error(A(189))
          }
        }
        if (n.alternate !== r) throw Error(A(190))
      }
      if (n.tag !== 3) throw Error(A(188))
      return n.stateNode.current === n ? e : t
    }
    function Iv(e) {
      var t = e.tag
      if (t === 5 || t === 26 || t === 27 || t === 6) return e
      for (e = e.child; e !== null; ) {
        if (((t = Iv(e)), t !== null)) return t
        e = e.sibling
      }
      return null
    }
    var Oe = Object.assign,
      LA = Symbol.for('react.element'),
      Yc = Symbol.for('react.transitional.element'),
      as = Symbol.for('react.portal'),
      Oi = Symbol.for('react.fragment'),
      Jv = Symbol.for('react.strict_mode'),
      bp = Symbol.for('react.profiler'),
      eb = Symbol.for('react.consumer'),
      Yr = Symbol.for('react.context'),
      ph = Symbol.for('react.forward_ref'),
      Sp = Symbol.for('react.suspense'),
      xp = Symbol.for('react.suspense_list'),
      hh = Symbol.for('react.memo'),
      Oo = Symbol.for('react.lazy'),
      Ep = Symbol.for('react.activity'),
      HA = Symbol.for('react.memo_cache_sentinel'),
      R1 = Symbol.iterator
    function Il(e) {
      return e === null || typeof e != 'object'
        ? null
        : ((e = (R1 && e[R1]) || e['@@iterator']),
          typeof e == 'function' ? e : null)
    }
    var VA = Symbol.for('react.client.reference')
    function Cp(e) {
      if (e == null) return null
      if (typeof e == 'function')
        return e.$$typeof === VA ? null : e.displayName || e.name || null
      if (typeof e == 'string') return e
      switch (e) {
        case Oi:
          return 'Fragment'
        case bp:
          return 'Profiler'
        case Jv:
          return 'StrictMode'
        case Sp:
          return 'Suspense'
        case xp:
          return 'SuspenseList'
        case Ep:
          return 'Activity'
      }
      if (typeof e == 'object')
        switch (e.$$typeof) {
          case as:
            return 'Portal'
          case Yr:
            return e.displayName || 'Context'
          case eb:
            return (e._context.displayName || 'Context') + '.Consumer'
          case ph:
            var t = e.render
            return (
              (e = e.displayName),
              e ||
                ((e = t.displayName || t.name || ''),
                (e = e !== '' ? 'ForwardRef(' + e + ')' : 'ForwardRef')),
              e
            )
          case hh:
            return (
              (t = e.displayName || null),
              t !== null ? t : Cp(e.type) || 'Memo'
            )
          case Oo:
            ;((t = e._payload), (e = e._init))
            try {
              return Cp(e(t))
            } catch {}
        }
      return null
    }
    var is = Array.isArray,
      H = Kv.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE,
      ae = zA.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE,
      Oa = { pending: !1, data: null, method: null, action: null },
      Rp = [],
      Mi = -1
    function Cr(e) {
      return { current: e }
    }
    function yt(e) {
      0 > Mi || ((e.current = Rp[Mi]), (Rp[Mi] = null), Mi--)
    }
    function be(e, t) {
      ;(Mi++, (Rp[Mi] = e.current), (e.current = t))
    }
    var Er = Cr(null),
      Cs = Cr(null),
      Bo = Cr(null),
      Tu = Cr(null)
    function Au(e, t) {
      switch ((be(Bo, t), be(Cs, e), be(Er, null), t.nodeType)) {
        case 9:
        case 11:
          e = (e = t.documentElement) && (e = e.namespaceURI) ? Nv(e) : 0
          break
        default:
          if (((e = t.tagName), (t = t.namespaceURI)))
            ((t = Nv(t)), (e = Sx(t, e)))
          else
            switch (e) {
              case 'svg':
                e = 1
                break
              case 'math':
                e = 2
                break
              default:
                e = 0
            }
      }
      ;(yt(Er), be(Er, e))
    }
    function Yi() {
      ;(yt(Er), yt(Cs), yt(Bo))
    }
    function Tp(e) {
      e.memoizedState !== null && be(Tu, e)
      var t = Er.current,
        n = Sx(t, e.type)
      t !== n && (be(Cs, e), be(Er, n))
    }
    function Ou(e) {
      ;(Cs.current === e && (yt(Er), yt(Cs)),
        Tu.current === e && (yt(Tu), (Ls._currentValue = Oa)))
    }
    var $d, T1
    function Ca(e) {
      if ($d === void 0)
        try {
          throw Error()
        } catch (n) {
          var t = n.stack.trim().match(/\n( *(at )?)/)
          ;(($d = (t && t[1]) || ''),
            (T1 =
              -1 <
              n.stack.indexOf(`
    at`)
                ? ' (<anonymous>)'
                : -1 < n.stack.indexOf('@')
                  ? '@unknown:0:0'
                  : ''))
        }
      return (
        `
` +
        $d +
        e +
        T1
      )
    }
    var Pd = !1
    function qd(e, t) {
      if (!e || Pd) return ''
      Pd = !0
      var n = Error.prepareStackTrace
      Error.prepareStackTrace = void 0
      try {
        var r = {
          DetermineComponentFrameRoot: function () {
            try {
              if (t) {
                var m = function () {
                  throw Error()
                }
                if (
                  (Object.defineProperty(m.prototype, 'props', {
                    set: function () {
                      throw Error()
                    }
                  }),
                  typeof Reflect == 'object' && Reflect.construct)
                ) {
                  try {
                    Reflect.construct(m, [])
                  } catch (d) {
                    var f = d
                  }
                  Reflect.construct(e, [], m)
                } else {
                  try {
                    m.call()
                  } catch (d) {
                    f = d
                  }
                  e.call(m.prototype)
                }
              } else {
                try {
                  throw Error()
                } catch (d) {
                  f = d
                }
                ;(m = e()) &&
                  typeof m.catch == 'function' &&
                  m.catch(function () {})
              }
            } catch (d) {
              if (d && f && typeof d.stack == 'string')
                return [d.stack, f.stack]
            }
            return [null, null]
          }
        }
        r.DetermineComponentFrameRoot.displayName =
          'DetermineComponentFrameRoot'
        var o = Object.getOwnPropertyDescriptor(
          r.DetermineComponentFrameRoot,
          'name'
        )
        o &&
          o.configurable &&
          Object.defineProperty(r.DetermineComponentFrameRoot, 'name', {
            value: 'DetermineComponentFrameRoot'
          })
        var a = r.DetermineComponentFrameRoot(),
          i = a[0],
          l = a[1]
        if (i && l) {
          var s = i.split(`
`),
            c = l.split(`
`)
          for (
            o = r = 0;
            r < s.length && !s[r].includes('DetermineComponentFrameRoot');
          )
            r++
          for (
            ;
            o < c.length && !c[o].includes('DetermineComponentFrameRoot');
          )
            o++
          if (r === s.length || o === c.length)
            for (
              r = s.length - 1, o = c.length - 1;
              1 <= r && 0 <= o && s[r] !== c[o];
            )
              o--
          for (; 1 <= r && 0 <= o; r--, o--)
            if (s[r] !== c[o]) {
              if (r !== 1 || o !== 1)
                do
                  if ((r--, o--, 0 > o || s[r] !== c[o])) {
                    var u =
                      `
` + s[r].replace(' at new ', ' at ')
                    return (
                      e.displayName &&
                        u.includes('<anonymous>') &&
                        (u = u.replace('<anonymous>', e.displayName)),
                      u
                    )
                  }
                while (1 <= r && 0 <= o)
              break
            }
        }
      } finally {
        ;((Pd = !1), (Error.prepareStackTrace = n))
      }
      return (n = e ? e.displayName || e.name : '') ? Ca(n) : ''
    }
    function UA(e, t) {
      switch (e.tag) {
        case 26:
        case 27:
        case 5:
          return Ca(e.type)
        case 16:
          return Ca('Lazy')
        case 13:
          return e.child !== t && t !== null
            ? Ca('Suspense Fallback')
            : Ca('Suspense')
        case 19:
          return Ca('SuspenseList')
        case 0:
        case 15:
          return qd(e.type, !1)
        case 11:
          return qd(e.type.render, !1)
        case 1:
          return qd(e.type, !0)
        case 31:
          return Ca('Activity')
        default:
          return ''
      }
    }
    function A1(e) {
      try {
        var t = '',
          n = null
        do ((t += UA(e, n)), (n = e), (e = e.return))
        while (e)
        return t
      } catch (r) {
        return (
          `
Error generating stack: ` +
          r.message +
          `
` +
          r.stack
        )
      }
    }
    var Ap = Object.prototype.hasOwnProperty,
      gh = lt.unstable_scheduleCallback,
      kd = lt.unstable_cancelCallback,
      BA = lt.unstable_shouldYield,
      jA = lt.unstable_requestPaint,
      hn = lt.unstable_now,
      $A = lt.unstable_getCurrentPriorityLevel,
      tb = lt.unstable_ImmediatePriority,
      nb = lt.unstable_UserBlockingPriority,
      Mu = lt.unstable_NormalPriority,
      PA = lt.unstable_LowPriority,
      rb = lt.unstable_IdlePriority,
      qA = lt.log,
      kA = lt.unstable_setDisableYieldValue,
      Bs = null,
      gn = null
    function Do(e) {
      if (
        (typeof qA == 'function' && kA(e),
        gn && typeof gn.setStrictMode == 'function')
      )
        try {
          gn.setStrictMode(Bs, e)
        } catch {}
    }
    var yn = Math.clz32 ? Math.clz32 : YA,
      FA = Math.log,
      XA = Math.LN2
    function YA(e) {
      return ((e >>>= 0), e === 0 ? 32 : (31 - ((FA(e) / XA) | 0)) | 0)
    }
    var Gc = 256,
      Kc = 262144,
      Qc = 4194304
    function Ra(e) {
      var t = e & 42
      if (t !== 0) return t
      switch (e & -e) {
        case 1:
          return 1
        case 2:
          return 2
        case 4:
          return 4
        case 8:
          return 8
        case 16:
          return 16
        case 32:
          return 32
        case 64:
          return 64
        case 128:
          return 128
        case 256:
        case 512:
        case 1024:
        case 2048:
        case 4096:
        case 8192:
        case 16384:
        case 32768:
        case 65536:
        case 131072:
          return e & 261888
        case 262144:
        case 524288:
        case 1048576:
        case 2097152:
          return e & 3932160
        case 4194304:
        case 8388608:
        case 16777216:
        case 33554432:
          return e & 62914560
        case 67108864:
          return 67108864
        case 134217728:
          return 134217728
        case 268435456:
          return 268435456
        case 536870912:
          return 536870912
        case 1073741824:
          return 0
        default:
          return e
      }
    }
    function ef(e, t, n) {
      var r = e.pendingLanes
      if (r === 0) return 0
      var o = 0,
        a = e.suspendedLanes,
        i = e.pingedLanes
      e = e.warmLanes
      var l = r & 134217727
      return (
        l !== 0
          ? ((r = l & ~a),
            r !== 0
              ? (o = Ra(r))
              : ((i &= l),
                i !== 0
                  ? (o = Ra(i))
                  : n || ((n = l & ~e), n !== 0 && (o = Ra(n)))))
          : ((l = r & ~a),
            l !== 0
              ? (o = Ra(l))
              : i !== 0
                ? (o = Ra(i))
                : n || ((n = r & ~e), n !== 0 && (o = Ra(n)))),
        o === 0
          ? 0
          : t !== 0 &&
              t !== o &&
              (t & a) === 0 &&
              ((a = o & -o),
              (n = t & -t),
              a >= n || (a === 32 && (n & 4194048) !== 0))
            ? t
            : o
      )
    }
    function js(e, t) {
      return (e.pendingLanes & ~(e.suspendedLanes & ~e.pingedLanes) & t) === 0
    }
    function GA(e, t) {
      switch (e) {
        case 1:
        case 2:
        case 4:
        case 8:
        case 64:
          return t + 250
        case 16:
        case 32:
        case 128:
        case 256:
        case 512:
        case 1024:
        case 2048:
        case 4096:
        case 8192:
        case 16384:
        case 32768:
        case 65536:
        case 131072:
        case 262144:
        case 524288:
        case 1048576:
        case 2097152:
          return t + 5e3
        case 4194304:
        case 8388608:
        case 16777216:
        case 33554432:
          return -1
        case 67108864:
        case 134217728:
        case 268435456:
        case 536870912:
        case 1073741824:
          return -1
        default:
          return -1
      }
    }
    function ob() {
      var e = Qc
      return ((Qc <<= 1), (Qc & 62914560) === 0 && (Qc = 4194304), e)
    }
    function Fd(e) {
      for (var t = [], n = 0; 31 > n; n++) t.push(e)
      return t
    }
    function $s(e, t) {
      ;((e.pendingLanes |= t),
        t !== 268435456 &&
          ((e.suspendedLanes = 0), (e.pingedLanes = 0), (e.warmLanes = 0)))
    }
    function KA(e, t, n, r, o, a) {
      var i = e.pendingLanes
      ;((e.pendingLanes = n),
        (e.suspendedLanes = 0),
        (e.pingedLanes = 0),
        (e.warmLanes = 0),
        (e.expiredLanes &= n),
        (e.entangledLanes &= n),
        (e.errorRecoveryDisabledLanes &= n),
        (e.shellSuspendCounter = 0))
      var l = e.entanglements,
        s = e.expirationTimes,
        c = e.hiddenUpdates
      for (n = i & ~n; 0 < n; ) {
        var u = 31 - yn(n),
          m = 1 << u
        ;((l[u] = 0), (s[u] = -1))
        var f = c[u]
        if (f !== null)
          for (c[u] = null, u = 0; u < f.length; u++) {
            var d = f[u]
            d !== null && (d.lane &= -536870913)
          }
        n &= ~m
      }
      ;(r !== 0 && ab(e, r, 0),
        a !== 0 &&
          o === 0 &&
          e.tag !== 0 &&
          (e.suspendedLanes |= a & ~(i & ~t)))
    }
    function ab(e, t, n) {
      ;((e.pendingLanes |= t), (e.suspendedLanes &= ~t))
      var r = 31 - yn(t)
      ;((e.entangledLanes |= t),
        (e.entanglements[r] = e.entanglements[r] | 1073741824 | (n & 261930)))
    }
    function ib(e, t) {
      var n = (e.entangledLanes |= t)
      for (e = e.entanglements; n; ) {
        var r = 31 - yn(n),
          o = 1 << r
        ;((o & t) | (e[r] & t) && (e[r] |= t), (n &= ~o))
      }
    }
    function lb(e, t) {
      var n = t & -t
      return (
        (n = (n & 42) !== 0 ? 1 : yh(n)),
        (n & (e.suspendedLanes | t)) !== 0 ? 0 : n
      )
    }
    function yh(e) {
      switch (e) {
        case 2:
          e = 1
          break
        case 8:
          e = 4
          break
        case 32:
          e = 16
          break
        case 256:
        case 512:
        case 1024:
        case 2048:
        case 4096:
        case 8192:
        case 16384:
        case 32768:
        case 65536:
        case 131072:
        case 262144:
        case 524288:
        case 1048576:
        case 2097152:
        case 4194304:
        case 8388608:
        case 16777216:
        case 33554432:
          e = 128
          break
        case 268435456:
          e = 134217728
          break
        default:
          e = 0
      }
      return e
    }
    function vh(e) {
      return (
        (e &= -e),
        2 < e ? (8 < e ? ((e & 134217727) !== 0 ? 32 : 268435456) : 8) : 2
      )
    }
    function sb() {
      var e = ae.p
      return e !== 0 ? e : ((e = window.event), e === void 0 ? 32 : Nx(e.type))
    }
    function O1(e, t) {
      var n = ae.p
      try {
        return ((ae.p = e), t())
      } finally {
        ae.p = n
      }
    }
    var Wo = Math.random().toString(36).slice(2),
      At = '__reactFiber$' + Wo,
      Jt = '__reactProps$' + Wo,
      rl = '__reactContainer$' + Wo,
      Op = '__reactEvents$' + Wo,
      QA = '__reactListeners$' + Wo,
      ZA = '__reactHandles$' + Wo,
      M1 = '__reactResources$' + Wo,
      Ps = '__reactMarker$' + Wo
    function bh(e) {
      ;(delete e[At], delete e[Jt], delete e[Op], delete e[QA], delete e[ZA])
    }
    function _i(e) {
      var t = e[At]
      if (t) return t
      for (var n = e.parentNode; n; ) {
        if ((t = n[rl] || n[At])) {
          if (
            ((n = t.alternate),
            t.child !== null || (n !== null && n.child !== null))
          )
            for (e = Vv(e); e !== null; ) {
              if ((n = e[At])) return n
              e = Vv(e)
            }
          return t
        }
        ;((e = n), (n = e.parentNode))
      }
      return null
    }
    function ol(e) {
      if ((e = e[At] || e[rl])) {
        var t = e.tag
        if (
          t === 5 ||
          t === 6 ||
          t === 13 ||
          t === 31 ||
          t === 26 ||
          t === 27 ||
          t === 3
        )
          return e
      }
      return null
    }
    function ls(e) {
      var t = e.tag
      if (t === 5 || t === 26 || t === 27 || t === 6) return e.stateNode
      throw Error(A(33))
    }
    function ji(e) {
      var t = e[M1]
      return (
        t ||
          (t = e[M1] =
            { hoistableStyles: new Map(), hoistableScripts: new Map() }),
        t
      )
    }
    function gt(e) {
      e[Ps] = !0
    }
    var cb = new Set(),
      ub = {}
    function Ua(e, t) {
      ;(Gi(e, t), Gi(e + 'Capture', t))
    }
    function Gi(e, t) {
      for (ub[e] = t, e = 0; e < t.length; e++) cb.add(t[e])
    }
    var WA = RegExp(
        '^[:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD][:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD\\-.0-9\\u00B7\\u0300-\\u036F\\u203F-\\u2040]*$'
      ),
      _1 = {},
      w1 = {}
    function IA(e) {
      return Ap.call(w1, e)
        ? !0
        : Ap.call(_1, e)
          ? !1
          : WA.test(e)
            ? (w1[e] = !0)
            : ((_1[e] = !0), !1)
    }
    function uu(e, t, n) {
      if (IA(t))
        if (n === null) e.removeAttribute(t)
        else {
          switch (typeof n) {
            case 'undefined':
            case 'function':
            case 'symbol':
              e.removeAttribute(t)
              return
            case 'boolean':
              var r = t.toLowerCase().slice(0, 5)
              if (r !== 'data-' && r !== 'aria-') {
                e.removeAttribute(t)
                return
              }
          }
          e.setAttribute(t, '' + n)
        }
    }
    function Zc(e, t, n) {
      if (n === null) e.removeAttribute(t)
      else {
        switch (typeof n) {
          case 'undefined':
          case 'function':
          case 'symbol':
          case 'boolean':
            e.removeAttribute(t)
            return
        }
        e.setAttribute(t, '' + n)
      }
    }
    function jr(e, t, n, r) {
      if (r === null) e.removeAttribute(n)
      else {
        switch (typeof r) {
          case 'undefined':
          case 'function':
          case 'symbol':
          case 'boolean':
            e.removeAttribute(n)
            return
        }
        e.setAttributeNS(t, n, '' + r)
      }
    }
    function Dn(e) {
      switch (typeof e) {
        case 'bigint':
        case 'boolean':
        case 'number':
        case 'string':
        case 'undefined':
          return e
        case 'object':
          return e
        default:
          return ''
      }
    }
    function fb(e) {
      var t = e.type
      return (
        (e = e.nodeName) &&
        e.toLowerCase() === 'input' &&
        (t === 'checkbox' || t === 'radio')
      )
    }
    function JA(e, t, n) {
      var r = Object.getOwnPropertyDescriptor(e.constructor.prototype, t)
      if (
        !e.hasOwnProperty(t) &&
        typeof r < 'u' &&
        typeof r.get == 'function' &&
        typeof r.set == 'function'
      ) {
        var o = r.get,
          a = r.set
        return (
          Object.defineProperty(e, t, {
            configurable: !0,
            get: function () {
              return o.call(this)
            },
            set: function (i) {
              ;((n = '' + i), a.call(this, i))
            }
          }),
          Object.defineProperty(e, t, { enumerable: r.enumerable }),
          {
            getValue: function () {
              return n
            },
            setValue: function (i) {
              n = '' + i
            },
            stopTracking: function () {
              ;((e._valueTracker = null), delete e[t])
            }
          }
        )
      }
    }
    function Mp(e) {
      if (!e._valueTracker) {
        var t = fb(e) ? 'checked' : 'value'
        e._valueTracker = JA(e, t, '' + e[t])
      }
    }
    function mb(e) {
      if (!e) return !1
      var t = e._valueTracker
      if (!t) return !0
      var n = t.getValue(),
        r = ''
      return (
        e && (r = fb(e) ? (e.checked ? 'true' : 'false') : e.value),
        (e = r),
        e !== n ? (t.setValue(e), !0) : !1
      )
    }
    function _u(e) {
      if (
        ((e = e || (typeof document < 'u' ? document : void 0)), typeof e > 'u')
      )
        return null
      try {
        return e.activeElement || e.body
      } catch {
        return e.body
      }
    }
    var eO = /[\n"\\]/g
    function Vn(e) {
      return e.replace(eO, function (t) {
        return '\\' + t.charCodeAt(0).toString(16) + ' '
      })
    }
    function _p(e, t, n, r, o, a, i, l) {
      ;((e.name = ''),
        i != null &&
        typeof i != 'function' &&
        typeof i != 'symbol' &&
        typeof i != 'boolean'
          ? (e.type = i)
          : e.removeAttribute('type'),
        t != null
          ? i === 'number'
            ? ((t === 0 && e.value === '') || e.value != t) &&
              (e.value = '' + Dn(t))
            : e.value !== '' + Dn(t) && (e.value = '' + Dn(t))
          : (i !== 'submit' && i !== 'reset') || e.removeAttribute('value'),
        t != null
          ? wp(e, i, Dn(t))
          : n != null
            ? wp(e, i, Dn(n))
            : r != null && e.removeAttribute('value'),
        o == null && a != null && (e.defaultChecked = !!a),
        o != null &&
          (e.checked = o && typeof o != 'function' && typeof o != 'symbol'),
        l != null &&
        typeof l != 'function' &&
        typeof l != 'symbol' &&
        typeof l != 'boolean'
          ? (e.name = '' + Dn(l))
          : e.removeAttribute('name'))
    }
    function db(e, t, n, r, o, a, i, l) {
      if (
        (a != null &&
          typeof a != 'function' &&
          typeof a != 'symbol' &&
          typeof a != 'boolean' &&
          (e.type = a),
        t != null || n != null)
      ) {
        if (!((a !== 'submit' && a !== 'reset') || t != null)) {
          Mp(e)
          return
        }
        ;((n = n != null ? '' + Dn(n) : ''),
          (t = t != null ? '' + Dn(t) : n),
          l || t === e.value || (e.value = t),
          (e.defaultValue = t))
      }
      ;((r = r ?? o),
        (r = typeof r != 'function' && typeof r != 'symbol' && !!r),
        (e.checked = l ? e.checked : !!r),
        (e.defaultChecked = !!r),
        i != null &&
          typeof i != 'function' &&
          typeof i != 'symbol' &&
          typeof i != 'boolean' &&
          (e.name = i),
        Mp(e))
    }
    function wp(e, t, n) {
      ;(t === 'number' && _u(e.ownerDocument) === e) ||
        e.defaultValue === '' + n ||
        (e.defaultValue = '' + n)
    }
    function $i(e, t, n, r) {
      if (((e = e.options), t)) {
        t = {}
        for (var o = 0; o < n.length; o++) t['$' + n[o]] = !0
        for (n = 0; n < e.length; n++)
          ((o = t.hasOwnProperty('$' + e[n].value)),
            e[n].selected !== o && (e[n].selected = o),
            o && r && (e[n].defaultSelected = !0))
      } else {
        for (n = '' + Dn(n), t = null, o = 0; o < e.length; o++) {
          if (e[o].value === n) {
            ;((e[o].selected = !0), r && (e[o].defaultSelected = !0))
            return
          }
          t !== null || e[o].disabled || (t = e[o])
        }
        t !== null && (t.selected = !0)
      }
    }
    function pb(e, t, n) {
      if (
        t != null &&
        ((t = '' + Dn(t)), t !== e.value && (e.value = t), n == null)
      ) {
        e.defaultValue !== t && (e.defaultValue = t)
        return
      }
      e.defaultValue = n != null ? '' + Dn(n) : ''
    }
    function hb(e, t, n, r) {
      if (t == null) {
        if (r != null) {
          if (n != null) throw Error(A(92))
          if (is(r)) {
            if (1 < r.length) throw Error(A(93))
            r = r[0]
          }
          n = r
        }
        ;(n == null && (n = ''), (t = n))
      }
      ;((n = Dn(t)),
        (e.defaultValue = n),
        (r = e.textContent),
        r === n && r !== '' && r !== null && (e.value = r),
        Mp(e))
    }
    function Ki(e, t) {
      if (t) {
        var n = e.firstChild
        if (n && n === e.lastChild && n.nodeType === 3) {
          n.nodeValue = t
          return
        }
      }
      e.textContent = t
    }
    var tO = new Set(
      'animationIterationCount aspectRatio borderImageOutset borderImageSlice borderImageWidth boxFlex boxFlexGroup boxOrdinalGroup columnCount columns flex flexGrow flexPositive flexShrink flexNegative flexOrder gridArea gridRow gridRowEnd gridRowSpan gridRowStart gridColumn gridColumnEnd gridColumnSpan gridColumnStart fontWeight lineClamp lineHeight opacity order orphans scale tabSize widows zIndex zoom fillOpacity floodOpacity stopOpacity strokeDasharray strokeDashoffset strokeMiterlimit strokeOpacity strokeWidth MozAnimationIterationCount MozBoxFlex MozBoxFlexGroup MozLineClamp msAnimationIterationCount msFlex msZoom msFlexGrow msFlexNegative msFlexOrder msFlexPositive msFlexShrink msGridColumn msGridColumnSpan msGridRow msGridRowSpan WebkitAnimationIterationCount WebkitBoxFlex WebKitBoxFlexGroup WebkitBoxOrdinalGroup WebkitColumnCount WebkitColumns WebkitFlex WebkitFlexGrow WebkitFlexPositive WebkitFlexShrink WebkitLineClamp'.split(
        ' '
      )
    )
    function N1(e, t, n) {
      var r = t.indexOf('--') === 0
      n == null || typeof n == 'boolean' || n === ''
        ? r
          ? e.setProperty(t, '')
          : t === 'float'
            ? (e.cssFloat = '')
            : (e[t] = '')
        : r
          ? e.setProperty(t, n)
          : typeof n != 'number' || n === 0 || tO.has(t)
            ? t === 'float'
              ? (e.cssFloat = n)
              : (e[t] = ('' + n).trim())
            : (e[t] = n + 'px')
    }
    function gb(e, t, n) {
      if (t != null && typeof t != 'object') throw Error(A(62))
      if (((e = e.style), n != null)) {
        for (var r in n)
          !n.hasOwnProperty(r) ||
            (t != null && t.hasOwnProperty(r)) ||
            (r.indexOf('--') === 0
              ? e.setProperty(r, '')
              : r === 'float'
                ? (e.cssFloat = '')
                : (e[r] = ''))
        for (var o in t)
          ((r = t[o]), t.hasOwnProperty(o) && n[o] !== r && N1(e, o, r))
      } else for (var a in t) t.hasOwnProperty(a) && N1(e, a, t[a])
    }
    function Sh(e) {
      if (e.indexOf('-') === -1) return !1
      switch (e) {
        case 'annotation-xml':
        case 'color-profile':
        case 'font-face':
        case 'font-face-src':
        case 'font-face-uri':
        case 'font-face-format':
        case 'font-face-name':
        case 'missing-glyph':
          return !1
        default:
          return !0
      }
    }
    var nO = new Map([
        ['acceptCharset', 'accept-charset'],
        ['htmlFor', 'for'],
        ['httpEquiv', 'http-equiv'],
        ['crossOrigin', 'crossorigin'],
        ['accentHeight', 'accent-height'],
        ['alignmentBaseline', 'alignment-baseline'],
        ['arabicForm', 'arabic-form'],
        ['baselineShift', 'baseline-shift'],
        ['capHeight', 'cap-height'],
        ['clipPath', 'clip-path'],
        ['clipRule', 'clip-rule'],
        ['colorInterpolation', 'color-interpolation'],
        ['colorInterpolationFilters', 'color-interpolation-filters'],
        ['colorProfile', 'color-profile'],
        ['colorRendering', 'color-rendering'],
        ['dominantBaseline', 'dominant-baseline'],
        ['enableBackground', 'enable-background'],
        ['fillOpacity', 'fill-opacity'],
        ['fillRule', 'fill-rule'],
        ['floodColor', 'flood-color'],
        ['floodOpacity', 'flood-opacity'],
        ['fontFamily', 'font-family'],
        ['fontSize', 'font-size'],
        ['fontSizeAdjust', 'font-size-adjust'],
        ['fontStretch', 'font-stretch'],
        ['fontStyle', 'font-style'],
        ['fontVariant', 'font-variant'],
        ['fontWeight', 'font-weight'],
        ['glyphName', 'glyph-name'],
        ['glyphOrientationHorizontal', 'glyph-orientation-horizontal'],
        ['glyphOrientationVertical', 'glyph-orientation-vertical'],
        ['horizAdvX', 'horiz-adv-x'],
        ['horizOriginX', 'horiz-origin-x'],
        ['imageRendering', 'image-rendering'],
        ['letterSpacing', 'letter-spacing'],
        ['lightingColor', 'lighting-color'],
        ['markerEnd', 'marker-end'],
        ['markerMid', 'marker-mid'],
        ['markerStart', 'marker-start'],
        ['overlinePosition', 'overline-position'],
        ['overlineThickness', 'overline-thickness'],
        ['paintOrder', 'paint-order'],
        ['panose-1', 'panose-1'],
        ['pointerEvents', 'pointer-events'],
        ['renderingIntent', 'rendering-intent'],
        ['shapeRendering', 'shape-rendering'],
        ['stopColor', 'stop-color'],
        ['stopOpacity', 'stop-opacity'],
        ['strikethroughPosition', 'strikethrough-position'],
        ['strikethroughThickness', 'strikethrough-thickness'],
        ['strokeDasharray', 'stroke-dasharray'],
        ['strokeDashoffset', 'stroke-dashoffset'],
        ['strokeLinecap', 'stroke-linecap'],
        ['strokeLinejoin', 'stroke-linejoin'],
        ['strokeMiterlimit', 'stroke-miterlimit'],
        ['strokeOpacity', 'stroke-opacity'],
        ['strokeWidth', 'stroke-width'],
        ['textAnchor', 'text-anchor'],
        ['textDecoration', 'text-decoration'],
        ['textRendering', 'text-rendering'],
        ['transformOrigin', 'transform-origin'],
        ['underlinePosition', 'underline-position'],
        ['underlineThickness', 'underline-thickness'],
        ['unicodeBidi', 'unicode-bidi'],
        ['unicodeRange', 'unicode-range'],
        ['unitsPerEm', 'units-per-em'],
        ['vAlphabetic', 'v-alphabetic'],
        ['vHanging', 'v-hanging'],
        ['vIdeographic', 'v-ideographic'],
        ['vMathematical', 'v-mathematical'],
        ['vectorEffect', 'vector-effect'],
        ['vertAdvY', 'vert-adv-y'],
        ['vertOriginX', 'vert-origin-x'],
        ['vertOriginY', 'vert-origin-y'],
        ['wordSpacing', 'word-spacing'],
        ['writingMode', 'writing-mode'],
        ['xmlnsXlink', 'xmlns:xlink'],
        ['xHeight', 'x-height']
      ]),
      rO =
        /^[\u0000-\u001F ]*j[\r\n\t]*a[\r\n\t]*v[\r\n\t]*a[\r\n\t]*s[\r\n\t]*c[\r\n\t]*r[\r\n\t]*i[\r\n\t]*p[\r\n\t]*t[\r\n\t]*:/i
    function fu(e) {
      return rO.test('' + e)
        ? "javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')"
        : e
    }
    function Gr() {}
    var Np = null
    function xh(e) {
      return (
        (e = e.target || e.srcElement || window),
        e.correspondingUseElement && (e = e.correspondingUseElement),
        e.nodeType === 3 ? e.parentNode : e
      )
    }
    var wi = null,
      Pi = null
    function z1(e) {
      var t = ol(e)
      if (t && (e = t.stateNode)) {
        var n = e[Jt] || null
        e: switch (((e = t.stateNode), t.type)) {
          case 'input':
            if (
              (_p(
                e,
                n.value,
                n.defaultValue,
                n.defaultValue,
                n.checked,
                n.defaultChecked,
                n.type,
                n.name
              ),
              (t = n.name),
              n.type === 'radio' && t != null)
            ) {
              for (n = e; n.parentNode; ) n = n.parentNode
              for (
                n = n.querySelectorAll(
                  'input[name="' + Vn('' + t) + '"][type="radio"]'
                ),
                  t = 0;
                t < n.length;
                t++
              ) {
                var r = n[t]
                if (r !== e && r.form === e.form) {
                  var o = r[Jt] || null
                  if (!o) throw Error(A(90))
                  _p(
                    r,
                    o.value,
                    o.defaultValue,
                    o.defaultValue,
                    o.checked,
                    o.defaultChecked,
                    o.type,
                    o.name
                  )
                }
              }
              for (t = 0; t < n.length; t++)
                ((r = n[t]), r.form === e.form && mb(r))
            }
            break e
          case 'textarea':
            pb(e, n.value, n.defaultValue)
            break e
          case 'select':
            ;((t = n.value), t != null && $i(e, !!n.multiple, t, !1))
        }
      }
    }
    var Xd = !1
    function yb(e, t, n) {
      if (Xd) return e(t, n)
      Xd = !0
      try {
        var r = e(t)
        return r
      } finally {
        if (
          ((Xd = !1),
          (wi !== null || Pi !== null) &&
            (df(), wi && ((t = wi), (e = Pi), (Pi = wi = null), z1(t), e)))
        )
          for (t = 0; t < e.length; t++) z1(e[t])
      }
    }
    function Rs(e, t) {
      var n = e.stateNode
      if (n === null) return null
      var r = n[Jt] || null
      if (r === null) return null
      n = r[t]
      e: switch (t) {
        case 'onClick':
        case 'onClickCapture':
        case 'onDoubleClick':
        case 'onDoubleClickCapture':
        case 'onMouseDown':
        case 'onMouseDownCapture':
        case 'onMouseMove':
        case 'onMouseMoveCapture':
        case 'onMouseUp':
        case 'onMouseUpCapture':
        case 'onMouseEnter':
          ;((r = !r.disabled) ||
            ((e = e.type),
            (r = !(
              e === 'button' ||
              e === 'input' ||
              e === 'select' ||
              e === 'textarea'
            ))),
            (e = !r))
          break e
        default:
          e = !1
      }
      if (e) return null
      if (n && typeof n != 'function') throw Error(A(231, t, typeof n))
      return n
    }
    var Ir = !(
        typeof window > 'u' ||
        typeof window.document > 'u' ||
        typeof window.document.createElement > 'u'
      ),
      zp = !1
    if (Ir)
      try {
        ;((Ei = {}),
          Object.defineProperty(Ei, 'passive', {
            get: function () {
              zp = !0
            }
          }),
          window.addEventListener('test', Ei, Ei),
          window.removeEventListener('test', Ei, Ei))
      } catch {
        zp = !1
      }
    var Ei,
      Lo = null,
      Eh = null,
      mu = null
    function vb() {
      if (mu) return mu
      var e,
        t = Eh,
        n = t.length,
        r,
        o = 'value' in Lo ? Lo.value : Lo.textContent,
        a = o.length
      for (e = 0; e < n && t[e] === o[e]; e++);
      var i = n - e
      for (r = 1; r <= i && t[n - r] === o[a - r]; r++);
      return (mu = o.slice(e, 1 < r ? 1 - r : void 0))
    }
    function du(e) {
      var t = e.keyCode
      return (
        'charCode' in e
          ? ((e = e.charCode), e === 0 && t === 13 && (e = 13))
          : (e = t),
        e === 10 && (e = 13),
        32 <= e || e === 13 ? e : 0
      )
    }
    function Wc() {
      return !0
    }
    function D1() {
      return !1
    }
    function en(e) {
      function t(n, r, o, a, i) {
        ;((this._reactName = n),
          (this._targetInst = o),
          (this.type = r),
          (this.nativeEvent = a),
          (this.target = i),
          (this.currentTarget = null))
        for (var l in e)
          e.hasOwnProperty(l) && ((n = e[l]), (this[l] = n ? n(a) : a[l]))
        return (
          (this.isDefaultPrevented = (
            a.defaultPrevented != null
              ? a.defaultPrevented
              : a.returnValue === !1
          )
            ? Wc
            : D1),
          (this.isPropagationStopped = D1),
          this
        )
      }
      return (
        Oe(t.prototype, {
          preventDefault: function () {
            this.defaultPrevented = !0
            var n = this.nativeEvent
            n &&
              (n.preventDefault
                ? n.preventDefault()
                : typeof n.returnValue != 'unknown' && (n.returnValue = !1),
              (this.isDefaultPrevented = Wc))
          },
          stopPropagation: function () {
            var n = this.nativeEvent
            n &&
              (n.stopPropagation
                ? n.stopPropagation()
                : typeof n.cancelBubble != 'unknown' && (n.cancelBubble = !0),
              (this.isPropagationStopped = Wc))
          },
          persist: function () {},
          isPersistent: Wc
        }),
        t
      )
    }
    var Ba = {
        eventPhase: 0,
        bubbles: 0,
        cancelable: 0,
        timeStamp: function (e) {
          return e.timeStamp || Date.now()
        },
        defaultPrevented: 0,
        isTrusted: 0
      },
      tf = en(Ba),
      qs = Oe({}, Ba, { view: 0, detail: 0 }),
      oO = en(qs),
      Yd,
      Gd,
      Jl,
      nf = Oe({}, qs, {
        screenX: 0,
        screenY: 0,
        clientX: 0,
        clientY: 0,
        pageX: 0,
        pageY: 0,
        ctrlKey: 0,
        shiftKey: 0,
        altKey: 0,
        metaKey: 0,
        getModifierState: Ch,
        button: 0,
        buttons: 0,
        relatedTarget: function (e) {
          return e.relatedTarget === void 0
            ? e.fromElement === e.srcElement
              ? e.toElement
              : e.fromElement
            : e.relatedTarget
        },
        movementX: function (e) {
          return 'movementX' in e
            ? e.movementX
            : (e !== Jl &&
                (Jl && e.type === 'mousemove'
                  ? ((Yd = e.screenX - Jl.screenX),
                    (Gd = e.screenY - Jl.screenY))
                  : (Gd = Yd = 0),
                (Jl = e)),
              Yd)
        },
        movementY: function (e) {
          return 'movementY' in e ? e.movementY : Gd
        }
      }),
      L1 = en(nf),
      aO = Oe({}, nf, { dataTransfer: 0 }),
      iO = en(aO),
      lO = Oe({}, qs, { relatedTarget: 0 }),
      Kd = en(lO),
      sO = Oe({}, Ba, { animationName: 0, elapsedTime: 0, pseudoElement: 0 }),
      cO = en(sO),
      uO = Oe({}, Ba, {
        clipboardData: function (e) {
          return 'clipboardData' in e ? e.clipboardData : window.clipboardData
        }
      }),
      fO = en(uO),
      mO = Oe({}, Ba, { data: 0 }),
      H1 = en(mO),
      dO = {
        Esc: 'Escape',
        Spacebar: ' ',
        Left: 'ArrowLeft',
        Up: 'ArrowUp',
        Right: 'ArrowRight',
        Down: 'ArrowDown',
        Del: 'Delete',
        Win: 'OS',
        Menu: 'ContextMenu',
        Apps: 'ContextMenu',
        Scroll: 'ScrollLock',
        MozPrintableKey: 'Unidentified'
      },
      pO = {
        8: 'Backspace',
        9: 'Tab',
        12: 'Clear',
        13: 'Enter',
        16: 'Shift',
        17: 'Control',
        18: 'Alt',
        19: 'Pause',
        20: 'CapsLock',
        27: 'Escape',
        32: ' ',
        33: 'PageUp',
        34: 'PageDown',
        35: 'End',
        36: 'Home',
        37: 'ArrowLeft',
        38: 'ArrowUp',
        39: 'ArrowRight',
        40: 'ArrowDown',
        45: 'Insert',
        46: 'Delete',
        112: 'F1',
        113: 'F2',
        114: 'F3',
        115: 'F4',
        116: 'F5',
        117: 'F6',
        118: 'F7',
        119: 'F8',
        120: 'F9',
        121: 'F10',
        122: 'F11',
        123: 'F12',
        144: 'NumLock',
        145: 'ScrollLock',
        224: 'Meta'
      },
      hO = {
        Alt: 'altKey',
        Control: 'ctrlKey',
        Meta: 'metaKey',
        Shift: 'shiftKey'
      }
    function gO(e) {
      var t = this.nativeEvent
      return t.getModifierState
        ? t.getModifierState(e)
        : (e = hO[e])
          ? !!t[e]
          : !1
    }
    function Ch() {
      return gO
    }
    var yO = Oe({}, qs, {
        key: function (e) {
          if (e.key) {
            var t = dO[e.key] || e.key
            if (t !== 'Unidentified') return t
          }
          return e.type === 'keypress'
            ? ((e = du(e)), e === 13 ? 'Enter' : String.fromCharCode(e))
            : e.type === 'keydown' || e.type === 'keyup'
              ? pO[e.keyCode] || 'Unidentified'
              : ''
        },
        code: 0,
        location: 0,
        ctrlKey: 0,
        shiftKey: 0,
        altKey: 0,
        metaKey: 0,
        repeat: 0,
        locale: 0,
        getModifierState: Ch,
        charCode: function (e) {
          return e.type === 'keypress' ? du(e) : 0
        },
        keyCode: function (e) {
          return e.type === 'keydown' || e.type === 'keyup' ? e.keyCode : 0
        },
        which: function (e) {
          return e.type === 'keypress'
            ? du(e)
            : e.type === 'keydown' || e.type === 'keyup'
              ? e.keyCode
              : 0
        }
      }),
      vO = en(yO),
      bO = Oe({}, nf, {
        pointerId: 0,
        width: 0,
        height: 0,
        pressure: 0,
        tangentialPressure: 0,
        tiltX: 0,
        tiltY: 0,
        twist: 0,
        pointerType: 0,
        isPrimary: 0
      }),
      V1 = en(bO),
      SO = Oe({}, qs, {
        touches: 0,
        targetTouches: 0,
        changedTouches: 0,
        altKey: 0,
        metaKey: 0,
        ctrlKey: 0,
        shiftKey: 0,
        getModifierState: Ch
      }),
      xO = en(SO),
      EO = Oe({}, Ba, { propertyName: 0, elapsedTime: 0, pseudoElement: 0 }),
      CO = en(EO),
      RO = Oe({}, nf, {
        deltaX: function (e) {
          return 'deltaX' in e
            ? e.deltaX
            : 'wheelDeltaX' in e
              ? -e.wheelDeltaX
              : 0
        },
        deltaY: function (e) {
          return 'deltaY' in e
            ? e.deltaY
            : 'wheelDeltaY' in e
              ? -e.wheelDeltaY
              : 'wheelDelta' in e
                ? -e.wheelDelta
                : 0
        },
        deltaZ: 0,
        deltaMode: 0
      }),
      TO = en(RO),
      AO = Oe({}, Ba, { newState: 0, oldState: 0 }),
      OO = en(AO),
      MO = [9, 13, 27, 32],
      Rh = Ir && 'CompositionEvent' in window,
      us = null
    Ir && 'documentMode' in document && (us = document.documentMode)
    var _O = Ir && 'TextEvent' in window && !us,
      bb = Ir && (!Rh || (us && 8 < us && 11 >= us)),
      U1 = ' ',
      B1 = !1
    function Sb(e, t) {
      switch (e) {
        case 'keyup':
          return MO.indexOf(t.keyCode) !== -1
        case 'keydown':
          return t.keyCode !== 229
        case 'keypress':
        case 'mousedown':
        case 'focusout':
          return !0
        default:
          return !1
      }
    }
    function xb(e) {
      return (
        (e = e.detail),
        typeof e == 'object' && 'data' in e ? e.data : null
      )
    }
    var Ni = !1
    function wO(e, t) {
      switch (e) {
        case 'compositionend':
          return xb(t)
        case 'keypress':
          return t.which !== 32 ? null : ((B1 = !0), U1)
        case 'textInput':
          return ((e = t.data), e === U1 && B1 ? null : e)
        default:
          return null
      }
    }
    function NO(e, t) {
      if (Ni)
        return e === 'compositionend' || (!Rh && Sb(e, t))
          ? ((e = vb()), (mu = Eh = Lo = null), (Ni = !1), e)
          : null
      switch (e) {
        case 'paste':
          return null
        case 'keypress':
          if (
            !(t.ctrlKey || t.altKey || t.metaKey) ||
            (t.ctrlKey && t.altKey)
          ) {
            if (t.char && 1 < t.char.length) return t.char
            if (t.which) return String.fromCharCode(t.which)
          }
          return null
        case 'compositionend':
          return bb && t.locale !== 'ko' ? null : t.data
        default:
          return null
      }
    }
    var zO = {
      color: !0,
      date: !0,
      datetime: !0,
      'datetime-local': !0,
      email: !0,
      month: !0,
      number: !0,
      password: !0,
      range: !0,
      search: !0,
      tel: !0,
      text: !0,
      time: !0,
      url: !0,
      week: !0
    }
    function j1(e) {
      var t = e && e.nodeName && e.nodeName.toLowerCase()
      return t === 'input' ? !!zO[e.type] : t === 'textarea'
    }
    function Eb(e, t, n, r) {
      ;(wi ? (Pi ? Pi.push(r) : (Pi = [r])) : (wi = r),
        (t = Gu(t, 'onChange')),
        0 < t.length &&
          ((n = new tf('onChange', 'change', null, n, r)),
          e.push({ event: n, listeners: t })))
    }
    var fs = null,
      Ts = null
    function DO(e) {
      yx(e, 0)
    }
    function rf(e) {
      var t = ls(e)
      if (mb(t)) return e
    }
    function $1(e, t) {
      if (e === 'change') return t
    }
    var Cb = !1
    Ir &&
      (Ir
        ? ((Jc = 'oninput' in document),
          Jc ||
            ((Qd = document.createElement('div')),
            Qd.setAttribute('oninput', 'return;'),
            (Jc = typeof Qd.oninput == 'function')),
          (Ic = Jc))
        : (Ic = !1),
      (Cb = Ic && (!document.documentMode || 9 < document.documentMode)))
    var Ic, Jc, Qd
    function P1() {
      fs && (fs.detachEvent('onpropertychange', Rb), (Ts = fs = null))
    }
    function Rb(e) {
      if (e.propertyName === 'value' && rf(Ts)) {
        var t = []
        ;(Eb(t, Ts, e, xh(e)), yb(DO, t))
      }
    }
    function LO(e, t, n) {
      e === 'focusin'
        ? (P1(), (fs = t), (Ts = n), fs.attachEvent('onpropertychange', Rb))
        : e === 'focusout' && P1()
    }
    function HO(e) {
      if (e === 'selectionchange' || e === 'keyup' || e === 'keydown')
        return rf(Ts)
    }
    function VO(e, t) {
      if (e === 'click') return rf(t)
    }
    function UO(e, t) {
      if (e === 'input' || e === 'change') return rf(t)
    }
    function BO(e, t) {
      return (e === t && (e !== 0 || 1 / e === 1 / t)) || (e !== e && t !== t)
    }
    var bn = typeof Object.is == 'function' ? Object.is : BO
    function As(e, t) {
      if (bn(e, t)) return !0
      if (
        typeof e != 'object' ||
        e === null ||
        typeof t != 'object' ||
        t === null
      )
        return !1
      var n = Object.keys(e),
        r = Object.keys(t)
      if (n.length !== r.length) return !1
      for (r = 0; r < n.length; r++) {
        var o = n[r]
        if (!Ap.call(t, o) || !bn(e[o], t[o])) return !1
      }
      return !0
    }
    function q1(e) {
      for (; e && e.firstChild; ) e = e.firstChild
      return e
    }
    function k1(e, t) {
      var n = q1(e)
      e = 0
      for (var r; n; ) {
        if (n.nodeType === 3) {
          if (((r = e + n.textContent.length), e <= t && r >= t))
            return { node: n, offset: t - e }
          e = r
        }
        e: {
          for (; n; ) {
            if (n.nextSibling) {
              n = n.nextSibling
              break e
            }
            n = n.parentNode
          }
          n = void 0
        }
        n = q1(n)
      }
    }
    function Tb(e, t) {
      return e && t
        ? e === t
          ? !0
          : e && e.nodeType === 3
            ? !1
            : t && t.nodeType === 3
              ? Tb(e, t.parentNode)
              : 'contains' in e
                ? e.contains(t)
                : e.compareDocumentPosition
                  ? !!(e.compareDocumentPosition(t) & 16)
                  : !1
        : !1
    }
    function Ab(e) {
      e =
        e != null &&
        e.ownerDocument != null &&
        e.ownerDocument.defaultView != null
          ? e.ownerDocument.defaultView
          : window
      for (var t = _u(e.document); t instanceof e.HTMLIFrameElement; ) {
        try {
          var n = typeof t.contentWindow.location.href == 'string'
        } catch {
          n = !1
        }
        if (n) e = t.contentWindow
        else break
        t = _u(e.document)
      }
      return t
    }
    function Th(e) {
      var t = e && e.nodeName && e.nodeName.toLowerCase()
      return (
        t &&
        ((t === 'input' &&
          (e.type === 'text' ||
            e.type === 'search' ||
            e.type === 'tel' ||
            e.type === 'url' ||
            e.type === 'password')) ||
          t === 'textarea' ||
          e.contentEditable === 'true')
      )
    }
    var jO = Ir && 'documentMode' in document && 11 >= document.documentMode,
      zi = null,
      Dp = null,
      ms = null,
      Lp = !1
    function F1(e, t, n) {
      var r =
        n.window === n ? n.document : n.nodeType === 9 ? n : n.ownerDocument
      Lp ||
        zi == null ||
        zi !== _u(r) ||
        ((r = zi),
        'selectionStart' in r && Th(r)
          ? (r = { start: r.selectionStart, end: r.selectionEnd })
          : ((r = (
              (r.ownerDocument && r.ownerDocument.defaultView) ||
              window
            ).getSelection()),
            (r = {
              anchorNode: r.anchorNode,
              anchorOffset: r.anchorOffset,
              focusNode: r.focusNode,
              focusOffset: r.focusOffset
            })),
        (ms && As(ms, r)) ||
          ((ms = r),
          (r = Gu(Dp, 'onSelect')),
          0 < r.length &&
            ((t = new tf('onSelect', 'select', null, t, n)),
            e.push({ event: t, listeners: r }),
            (t.target = zi))))
    }
    function Ea(e, t) {
      var n = {}
      return (
        (n[e.toLowerCase()] = t.toLowerCase()),
        (n['Webkit' + e] = 'webkit' + t),
        (n['Moz' + e] = 'moz' + t),
        n
      )
    }
    var Di = {
        animationend: Ea('Animation', 'AnimationEnd'),
        animationiteration: Ea('Animation', 'AnimationIteration'),
        animationstart: Ea('Animation', 'AnimationStart'),
        transitionrun: Ea('Transition', 'TransitionRun'),
        transitionstart: Ea('Transition', 'TransitionStart'),
        transitioncancel: Ea('Transition', 'TransitionCancel'),
        transitionend: Ea('Transition', 'TransitionEnd')
      },
      Zd = {},
      Ob = {}
    Ir &&
      ((Ob = document.createElement('div').style),
      'AnimationEvent' in window ||
        (delete Di.animationend.animation,
        delete Di.animationiteration.animation,
        delete Di.animationstart.animation),
      'TransitionEvent' in window || delete Di.transitionend.transition)
    function ja(e) {
      if (Zd[e]) return Zd[e]
      if (!Di[e]) return e
      var t = Di[e],
        n
      for (n in t) if (t.hasOwnProperty(n) && n in Ob) return (Zd[e] = t[n])
      return e
    }
    var Mb = ja('animationend'),
      _b = ja('animationiteration'),
      wb = ja('animationstart'),
      $O = ja('transitionrun'),
      PO = ja('transitionstart'),
      qO = ja('transitioncancel'),
      Nb = ja('transitionend'),
      zb = new Map(),
      Hp =
        'abort auxClick beforeToggle cancel canPlay canPlayThrough click close contextMenu copy cut drag dragEnd dragEnter dragExit dragLeave dragOver dragStart drop durationChange emptied encrypted ended error gotPointerCapture input invalid keyDown keyPress keyUp load loadedData loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver pointerUp progress rateChange reset resize seeked seeking stalled submit suspend timeUpdate touchCancel touchEnd touchStart volumeChange scroll toggle touchMove waiting wheel'.split(
          ' '
        )
    Hp.push('scrollEnd')
    function nr(e, t) {
      ;(zb.set(e, t), Ua(t, [e]))
    }
    var wu =
        typeof reportError == 'function'
          ? reportError
          : function (e) {
              if (
                typeof window == 'object' &&
                typeof window.ErrorEvent == 'function'
              ) {
                var t = new window.ErrorEvent('error', {
                  bubbles: !0,
                  cancelable: !0,
                  message:
                    typeof e == 'object' &&
                    e !== null &&
                    typeof e.message == 'string'
                      ? String(e.message)
                      : String(e),
                  error: e
                })
                if (!window.dispatchEvent(t)) return
              } else if (
                typeof process == 'object' &&
                typeof process.emit == 'function'
              ) {
                process.emit('uncaughtException', e)
                return
              }
              console.error(e)
            },
      zn = [],
      Li = 0,
      Ah = 0
    function of() {
      for (var e = Li, t = (Ah = Li = 0); t < e; ) {
        var n = zn[t]
        zn[t++] = null
        var r = zn[t]
        zn[t++] = null
        var o = zn[t]
        zn[t++] = null
        var a = zn[t]
        if (((zn[t++] = null), r !== null && o !== null)) {
          var i = r.pending
          ;(i === null ? (o.next = o) : ((o.next = i.next), (i.next = o)),
            (r.pending = o))
        }
        a !== 0 && Db(n, o, a)
      }
    }
    function af(e, t, n, r) {
      ;((zn[Li++] = e),
        (zn[Li++] = t),
        (zn[Li++] = n),
        (zn[Li++] = r),
        (Ah |= r),
        (e.lanes |= r),
        (e = e.alternate),
        e !== null && (e.lanes |= r))
    }
    function Oh(e, t, n, r) {
      return (af(e, t, n, r), Nu(e))
    }
    function $a(e, t) {
      return (af(e, null, null, t), Nu(e))
    }
    function Db(e, t, n) {
      e.lanes |= n
      var r = e.alternate
      r !== null && (r.lanes |= n)
      for (var o = !1, a = e.return; a !== null; )
        ((a.childLanes |= n),
          (r = a.alternate),
          r !== null && (r.childLanes |= n),
          a.tag === 22 &&
            ((e = a.stateNode), e === null || e._visibility & 1 || (o = !0)),
          (e = a),
          (a = a.return))
      return e.tag === 3
        ? ((a = e.stateNode),
          o &&
            t !== null &&
            ((o = 31 - yn(n)),
            (e = a.hiddenUpdates),
            (r = e[o]),
            r === null ? (e[o] = [t]) : r.push(t),
            (t.lane = n | 536870912)),
          a)
        : null
    }
    function Nu(e) {
      if (50 < xs) throw ((xs = 0), (nh = null), Error(A(185)))
      for (var t = e.return; t !== null; ) ((e = t), (t = e.return))
      return e.tag === 3 ? e.stateNode : null
    }
    var Hi = {}
    function kO(e, t, n, r) {
      ;((this.tag = e),
        (this.key = n),
        (this.sibling =
          this.child =
          this.return =
          this.stateNode =
          this.type =
          this.elementType =
            null),
        (this.index = 0),
        (this.refCleanup = this.ref = null),
        (this.pendingProps = t),
        (this.dependencies =
          this.memoizedState =
          this.updateQueue =
          this.memoizedProps =
            null),
        (this.mode = r),
        (this.subtreeFlags = this.flags = 0),
        (this.deletions = null),
        (this.childLanes = this.lanes = 0),
        (this.alternate = null))
    }
    function dn(e, t, n, r) {
      return new kO(e, t, n, r)
    }
    function Mh(e) {
      return ((e = e.prototype), !(!e || !e.isReactComponent))
    }
    function Qr(e, t) {
      var n = e.alternate
      return (
        n === null
          ? ((n = dn(e.tag, t, e.key, e.mode)),
            (n.elementType = e.elementType),
            (n.type = e.type),
            (n.stateNode = e.stateNode),
            (n.alternate = e),
            (e.alternate = n))
          : ((n.pendingProps = t),
            (n.type = e.type),
            (n.flags = 0),
            (n.subtreeFlags = 0),
            (n.deletions = null)),
        (n.flags = e.flags & 65011712),
        (n.childLanes = e.childLanes),
        (n.lanes = e.lanes),
        (n.child = e.child),
        (n.memoizedProps = e.memoizedProps),
        (n.memoizedState = e.memoizedState),
        (n.updateQueue = e.updateQueue),
        (t = e.dependencies),
        (n.dependencies =
          t === null ? null : { lanes: t.lanes, firstContext: t.firstContext }),
        (n.sibling = e.sibling),
        (n.index = e.index),
        (n.ref = e.ref),
        (n.refCleanup = e.refCleanup),
        n
      )
    }
    function Lb(e, t) {
      e.flags &= 65011714
      var n = e.alternate
      return (
        n === null
          ? ((e.childLanes = 0),
            (e.lanes = t),
            (e.child = null),
            (e.subtreeFlags = 0),
            (e.memoizedProps = null),
            (e.memoizedState = null),
            (e.updateQueue = null),
            (e.dependencies = null),
            (e.stateNode = null))
          : ((e.childLanes = n.childLanes),
            (e.lanes = n.lanes),
            (e.child = n.child),
            (e.subtreeFlags = 0),
            (e.deletions = null),
            (e.memoizedProps = n.memoizedProps),
            (e.memoizedState = n.memoizedState),
            (e.updateQueue = n.updateQueue),
            (e.type = n.type),
            (t = n.dependencies),
            (e.dependencies =
              t === null
                ? null
                : { lanes: t.lanes, firstContext: t.firstContext })),
        e
      )
    }
    function pu(e, t, n, r, o, a) {
      var i = 0
      if (((r = e), typeof e == 'function')) Mh(e) && (i = 1)
      else if (typeof e == 'string')
        i = YM(e, n, Er.current)
          ? 26
          : e === 'html' || e === 'head' || e === 'body'
            ? 27
            : 5
      else
        e: switch (e) {
          case Ep:
            return (
              (e = dn(31, n, t, o)),
              (e.elementType = Ep),
              (e.lanes = a),
              e
            )
          case Oi:
            return Ma(n.children, o, a, t)
          case Jv:
            ;((i = 8), (o |= 24))
            break
          case bp:
            return (
              (e = dn(12, n, t, o | 2)),
              (e.elementType = bp),
              (e.lanes = a),
              e
            )
          case Sp:
            return (
              (e = dn(13, n, t, o)),
              (e.elementType = Sp),
              (e.lanes = a),
              e
            )
          case xp:
            return (
              (e = dn(19, n, t, o)),
              (e.elementType = xp),
              (e.lanes = a),
              e
            )
          default:
            if (typeof e == 'object' && e !== null)
              switch (e.$$typeof) {
                case Yr:
                  i = 10
                  break e
                case eb:
                  i = 9
                  break e
                case ph:
                  i = 11
                  break e
                case hh:
                  i = 14
                  break e
                case Oo:
                  ;((i = 16), (r = null))
                  break e
              }
            ;((i = 29),
              (n = Error(A(130, e === null ? 'null' : typeof e, ''))),
              (r = null))
        }
      return (
        (t = dn(i, n, t, o)),
        (t.elementType = e),
        (t.type = r),
        (t.lanes = a),
        t
      )
    }
    function Ma(e, t, n, r) {
      return ((e = dn(7, e, r, t)), (e.lanes = n), e)
    }
    function Wd(e, t, n) {
      return ((e = dn(6, e, null, t)), (e.lanes = n), e)
    }
    function Hb(e) {
      var t = dn(18, null, null, 0)
      return ((t.stateNode = e), t)
    }
    function Id(e, t, n) {
      return (
        (t = dn(4, e.children !== null ? e.children : [], e.key, t)),
        (t.lanes = n),
        (t.stateNode = {
          containerInfo: e.containerInfo,
          pendingChildren: null,
          implementation: e.implementation
        }),
        t
      )
    }
    var X1 = new WeakMap()
    function Un(e, t) {
      if (typeof e == 'object' && e !== null) {
        var n = X1.get(e)
        return n !== void 0
          ? n
          : ((t = { value: e, source: t, stack: A1(t) }), X1.set(e, t), t)
      }
      return { value: e, source: t, stack: A1(t) }
    }
    var Vi = [],
      Ui = 0,
      zu = null,
      Os = 0,
      Ln = [],
      Hn = 0,
      Go = null,
      br = 1,
      Sr = ''
    function Fr(e, t) {
      ;((Vi[Ui++] = Os), (Vi[Ui++] = zu), (zu = e), (Os = t))
    }
    function Vb(e, t, n) {
      ;((Ln[Hn++] = br), (Ln[Hn++] = Sr), (Ln[Hn++] = Go), (Go = e))
      var r = br
      e = Sr
      var o = 32 - yn(r) - 1
      ;((r &= ~(1 << o)), (n += 1))
      var a = 32 - yn(t) + o
      if (30 < a) {
        var i = o - (o % 5)
        ;((a = (r & ((1 << i) - 1)).toString(32)),
          (r >>= i),
          (o -= i),
          (br = (1 << (32 - yn(t) + o)) | (n << o) | r),
          (Sr = a + e))
      } else ((br = (1 << a) | (n << o) | r), (Sr = e))
    }
    function _h(e) {
      e.return !== null && (Fr(e, 1), Vb(e, 1, 0))
    }
    function wh(e) {
      for (; e === zu; )
        ((zu = Vi[--Ui]), (Vi[Ui] = null), (Os = Vi[--Ui]), (Vi[Ui] = null))
      for (; e === Go; )
        ((Go = Ln[--Hn]),
          (Ln[Hn] = null),
          (Sr = Ln[--Hn]),
          (Ln[Hn] = null),
          (br = Ln[--Hn]),
          (Ln[Hn] = null))
    }
    function Ub(e, t) {
      ;((Ln[Hn++] = br),
        (Ln[Hn++] = Sr),
        (Ln[Hn++] = Go),
        (br = t.id),
        (Sr = t.overflow),
        (Go = e))
    }
    var Ot = null,
      Ae = null,
      W = !1,
      jo = null,
      Bn = !1,
      Vp = Error(A(519))
    function Ko(e) {
      var t = Error(
        A(
          418,
          1 < arguments.length && arguments[1] !== void 0 && arguments[1]
            ? 'text'
            : 'HTML',
          ''
        )
      )
      throw (Ms(Un(t, e)), Vp)
    }
    function Y1(e) {
      var t = e.stateNode,
        n = e.type,
        r = e.memoizedProps
      switch (((t[At] = e), (t[Jt] = r), n)) {
        case 'dialog':
          ;(Y('cancel', t), Y('close', t))
          break
        case 'iframe':
        case 'object':
        case 'embed':
          Y('load', t)
          break
        case 'video':
        case 'audio':
          for (n = 0; n < zs.length; n++) Y(zs[n], t)
          break
        case 'source':
          Y('error', t)
          break
        case 'img':
        case 'image':
        case 'link':
          ;(Y('error', t), Y('load', t))
          break
        case 'details':
          Y('toggle', t)
          break
        case 'input':
          ;(Y('invalid', t),
            db(
              t,
              r.value,
              r.defaultValue,
              r.checked,
              r.defaultChecked,
              r.type,
              r.name,
              !0
            ))
          break
        case 'select':
          Y('invalid', t)
          break
        case 'textarea':
          ;(Y('invalid', t), hb(t, r.value, r.defaultValue, r.children))
      }
      ;((n = r.children),
        (typeof n != 'string' &&
          typeof n != 'number' &&
          typeof n != 'bigint') ||
        t.textContent === '' + n ||
        r.suppressHydrationWarning === !0 ||
        bx(t.textContent, n)
          ? (r.popover != null && (Y('beforetoggle', t), Y('toggle', t)),
            r.onScroll != null && Y('scroll', t),
            r.onScrollEnd != null && Y('scrollend', t),
            r.onClick != null && (t.onclick = Gr),
            (t = !0))
          : (t = !1),
        t || Ko(e, !0))
    }
    function G1(e) {
      for (Ot = e.return; Ot; )
        switch (Ot.tag) {
          case 5:
          case 31:
          case 13:
            Bn = !1
            return
          case 27:
          case 3:
            Bn = !0
            return
          default:
            Ot = Ot.return
        }
    }
    function Ci(e) {
      if (e !== Ot) return !1
      if (!W) return (G1(e), (W = !0), !1)
      var t = e.tag,
        n
      if (
        ((n = t !== 3 && t !== 27) &&
          ((n = t === 5) &&
            ((n = e.type),
            (n =
              !(n !== 'form' && n !== 'button') ||
              lh(e.type, e.memoizedProps))),
          (n = !n)),
        n && Ae && Ko(e),
        G1(e),
        t === 13)
      ) {
        if (((e = e.memoizedState), (e = e !== null ? e.dehydrated : null), !e))
          throw Error(A(317))
        Ae = Hv(e)
      } else if (t === 31) {
        if (((e = e.memoizedState), (e = e !== null ? e.dehydrated : null), !e))
          throw Error(A(317))
        Ae = Hv(e)
      } else
        t === 27
          ? ((t = Ae),
            Io(e.type) ? ((e = fh), (fh = null), (Ae = e)) : (Ae = t))
          : (Ae = Ot ? $n(e.stateNode.nextSibling) : null)
      return !0
    }
    function za() {
      ;((Ae = Ot = null), (W = !1))
    }
    function Jd() {
      var e = jo
      return (
        e !== null &&
          (Wt === null ? (Wt = e) : Wt.push.apply(Wt, e), (jo = null)),
        e
      )
    }
    function Ms(e) {
      jo === null ? (jo = [e]) : jo.push(e)
    }
    var Up = Cr(null),
      Pa = null,
      Kr = null
    function _o(e, t, n) {
      ;(be(Up, t._currentValue), (t._currentValue = n))
    }
    function Zr(e) {
      ;((e._currentValue = Up.current), yt(Up))
    }
    function Bp(e, t, n) {
      for (; e !== null; ) {
        var r = e.alternate
        if (
          ((e.childLanes & t) !== t
            ? ((e.childLanes |= t), r !== null && (r.childLanes |= t))
            : r !== null && (r.childLanes & t) !== t && (r.childLanes |= t),
          e === n)
        )
          break
        e = e.return
      }
    }
    function jp(e, t, n, r) {
      var o = e.child
      for (o !== null && (o.return = e); o !== null; ) {
        var a = o.dependencies
        if (a !== null) {
          var i = o.child
          a = a.firstContext
          e: for (; a !== null; ) {
            var l = a
            a = o
            for (var s = 0; s < t.length; s++)
              if (l.context === t[s]) {
                ;((a.lanes |= n),
                  (l = a.alternate),
                  l !== null && (l.lanes |= n),
                  Bp(a.return, n, e),
                  r || (i = null))
                break e
              }
            a = l.next
          }
        } else if (o.tag === 18) {
          if (((i = o.return), i === null)) throw Error(A(341))
          ;((i.lanes |= n),
            (a = i.alternate),
            a !== null && (a.lanes |= n),
            Bp(i, n, e),
            (i = null))
        } else i = o.child
        if (i !== null) i.return = o
        else
          for (i = o; i !== null; ) {
            if (i === e) {
              i = null
              break
            }
            if (((o = i.sibling), o !== null)) {
              ;((o.return = i.return), (i = o))
              break
            }
            i = i.return
          }
        o = i
      }
    }
    function al(e, t, n, r) {
      e = null
      for (var o = t, a = !1; o !== null; ) {
        if (!a) {
          if ((o.flags & 524288) !== 0) a = !0
          else if ((o.flags & 262144) !== 0) break
        }
        if (o.tag === 10) {
          var i = o.alternate
          if (i === null) throw Error(A(387))
          if (((i = i.memoizedProps), i !== null)) {
            var l = o.type
            bn(o.pendingProps.value, i.value) ||
              (e !== null ? e.push(l) : (e = [l]))
          }
        } else if (o === Tu.current) {
          if (((i = o.alternate), i === null)) throw Error(A(387))
          i.memoizedState.memoizedState !== o.memoizedState.memoizedState &&
            (e !== null ? e.push(Ls) : (e = [Ls]))
        }
        o = o.return
      }
      ;(e !== null && jp(t, e, n, r), (t.flags |= 262144))
    }
    function Du(e) {
      for (e = e.firstContext; e !== null; ) {
        if (!bn(e.context._currentValue, e.memoizedValue)) return !0
        e = e.next
      }
      return !1
    }
    function Da(e) {
      ;((Pa = e),
        (Kr = null),
        (e = e.dependencies),
        e !== null && (e.firstContext = null))
    }
    function Mt(e) {
      return Bb(Pa, e)
    }
    function eu(e, t) {
      return (Pa === null && Da(e), Bb(e, t))
    }
    function Bb(e, t) {
      var n = t._currentValue
      if (((t = { context: t, memoizedValue: n, next: null }), Kr === null)) {
        if (e === null) throw Error(A(308))
        ;((Kr = t),
          (e.dependencies = { lanes: 0, firstContext: t }),
          (e.flags |= 524288))
      } else Kr = Kr.next = t
      return n
    }
    var FO =
        typeof AbortController < 'u'
          ? AbortController
          : function () {
              var e = [],
                t = (this.signal = {
                  aborted: !1,
                  addEventListener: function (n, r) {
                    e.push(r)
                  }
                })
              this.abort = function () {
                ;((t.aborted = !0),
                  e.forEach(function (n) {
                    return n()
                  }))
              }
            },
      XO = lt.unstable_scheduleCallback,
      YO = lt.unstable_NormalPriority,
      et = {
        $$typeof: Yr,
        Consumer: null,
        Provider: null,
        _currentValue: null,
        _currentValue2: null,
        _threadCount: 0
      }
    function Nh() {
      return { controller: new FO(), data: new Map(), refCount: 0 }
    }
    function ks(e) {
      ;(e.refCount--,
        e.refCount === 0 &&
          XO(YO, function () {
            e.controller.abort()
          }))
    }
    var ds = null,
      $p = 0,
      Qi = 0,
      qi = null
    function GO(e, t) {
      if (ds === null) {
        var n = (ds = [])
        ;(($p = 0),
          (Qi = ng()),
          (qi = {
            status: 'pending',
            value: void 0,
            then: function (r) {
              n.push(r)
            }
          }))
      }
      return ($p++, t.then(K1, K1), t)
    }
    function K1() {
      if (--$p === 0 && ds !== null) {
        qi !== null && (qi.status = 'fulfilled')
        var e = ds
        ;((ds = null), (Qi = 0), (qi = null))
        for (var t = 0; t < e.length; t++) (0, e[t])()
      }
    }
    function KO(e, t) {
      var n = [],
        r = {
          status: 'pending',
          value: null,
          reason: null,
          then: function (o) {
            n.push(o)
          }
        }
      return (
        e.then(
          function () {
            ;((r.status = 'fulfilled'), (r.value = t))
            for (var o = 0; o < n.length; o++) (0, n[o])(t)
          },
          function (o) {
            for (r.status = 'rejected', r.reason = o, o = 0; o < n.length; o++)
              (0, n[o])(void 0)
          }
        ),
        r
      )
    }
    var Q1 = H.S
    H.S = function (e, t) {
      ;((IS = hn()),
        typeof t == 'object' &&
          t !== null &&
          typeof t.then == 'function' &&
          GO(e, t),
        Q1 !== null && Q1(e, t))
    }
    var _a = Cr(null)
    function zh() {
      var e = _a.current
      return e !== null ? e : ye.pooledCache
    }
    function hu(e, t) {
      t === null ? be(_a, _a.current) : be(_a, t.pool)
    }
    function jb() {
      var e = zh()
      return e === null ? null : { parent: et._currentValue, pool: e }
    }
    var il = Error(A(460)),
      Dh = Error(A(474)),
      lf = Error(A(542)),
      Lu = { then: function () {} }
    function Z1(e) {
      return ((e = e.status), e === 'fulfilled' || e === 'rejected')
    }
    function $b(e, t, n) {
      switch (
        ((n = e[n]),
        n === void 0 ? e.push(t) : n !== t && (t.then(Gr, Gr), (t = n)),
        t.status)
      ) {
        case 'fulfilled':
          return t.value
        case 'rejected':
          throw ((e = t.reason), I1(e), e)
        default:
          if (typeof t.status == 'string') t.then(Gr, Gr)
          else {
            if (((e = ye), e !== null && 100 < e.shellSuspendCounter))
              throw Error(A(482))
            ;((e = t),
              (e.status = 'pending'),
              e.then(
                function (r) {
                  if (t.status === 'pending') {
                    var o = t
                    ;((o.status = 'fulfilled'), (o.value = r))
                  }
                },
                function (r) {
                  if (t.status === 'pending') {
                    var o = t
                    ;((o.status = 'rejected'), (o.reason = r))
                  }
                }
              ))
          }
          switch (t.status) {
            case 'fulfilled':
              return t.value
            case 'rejected':
              throw ((e = t.reason), I1(e), e)
          }
          throw ((wa = t), il)
      }
    }
    function Ta(e) {
      try {
        var t = e._init
        return t(e._payload)
      } catch (n) {
        throw n !== null && typeof n == 'object' && typeof n.then == 'function'
          ? ((wa = n), il)
          : n
      }
    }
    var wa = null
    function W1() {
      if (wa === null) throw Error(A(459))
      var e = wa
      return ((wa = null), e)
    }
    function I1(e) {
      if (e === il || e === lf) throw Error(A(483))
    }
    var ki = null,
      _s = 0
    function tu(e) {
      var t = _s
      return ((_s += 1), ki === null && (ki = []), $b(ki, e, t))
    }
    function es(e, t) {
      ;((t = t.props.ref), (e.ref = t !== void 0 ? t : null))
    }
    function nu(e, t) {
      throw t.$$typeof === LA
        ? Error(A(525))
        : ((e = Object.prototype.toString.call(t)),
          Error(
            A(
              31,
              e === '[object Object]'
                ? 'object with keys {' + Object.keys(t).join(', ') + '}'
                : e
            )
          ))
    }
    function Pb(e) {
      function t(p, h) {
        if (e) {
          var g = p.deletions
          g === null ? ((p.deletions = [h]), (p.flags |= 16)) : g.push(h)
        }
      }
      function n(p, h) {
        if (!e) return null
        for (; h !== null; ) (t(p, h), (h = h.sibling))
        return null
      }
      function r(p) {
        for (var h = new Map(); p !== null; )
          (p.key !== null ? h.set(p.key, p) : h.set(p.index, p),
            (p = p.sibling))
        return h
      }
      function o(p, h) {
        return ((p = Qr(p, h)), (p.index = 0), (p.sibling = null), p)
      }
      function a(p, h, g) {
        return (
          (p.index = g),
          e
            ? ((g = p.alternate),
              g !== null
                ? ((g = g.index), g < h ? ((p.flags |= 67108866), h) : g)
                : ((p.flags |= 67108866), h))
            : ((p.flags |= 1048576), h)
        )
      }
      function i(p) {
        return (e && p.alternate === null && (p.flags |= 67108866), p)
      }
      function l(p, h, g, y) {
        return h === null || h.tag !== 6
          ? ((h = Wd(g, p.mode, y)), (h.return = p), h)
          : ((h = o(h, g)), (h.return = p), h)
      }
      function s(p, h, g, y) {
        var S = g.type
        return S === Oi
          ? u(p, h, g.props.children, y, g.key)
          : h !== null &&
              (h.elementType === S ||
                (typeof S == 'object' &&
                  S !== null &&
                  S.$$typeof === Oo &&
                  Ta(S) === h.type))
            ? ((h = o(h, g.props)), es(h, g), (h.return = p), h)
            : ((h = pu(g.type, g.key, g.props, null, p.mode, y)),
              es(h, g),
              (h.return = p),
              h)
      }
      function c(p, h, g, y) {
        return h === null ||
          h.tag !== 4 ||
          h.stateNode.containerInfo !== g.containerInfo ||
          h.stateNode.implementation !== g.implementation
          ? ((h = Id(g, p.mode, y)), (h.return = p), h)
          : ((h = o(h, g.children || [])), (h.return = p), h)
      }
      function u(p, h, g, y, S) {
        return h === null || h.tag !== 7
          ? ((h = Ma(g, p.mode, y, S)), (h.return = p), h)
          : ((h = o(h, g)), (h.return = p), h)
      }
      function m(p, h, g) {
        if (
          (typeof h == 'string' && h !== '') ||
          typeof h == 'number' ||
          typeof h == 'bigint'
        )
          return ((h = Wd('' + h, p.mode, g)), (h.return = p), h)
        if (typeof h == 'object' && h !== null) {
          switch (h.$$typeof) {
            case Yc:
              return (
                (g = pu(h.type, h.key, h.props, null, p.mode, g)),
                es(g, h),
                (g.return = p),
                g
              )
            case as:
              return ((h = Id(h, p.mode, g)), (h.return = p), h)
            case Oo:
              return ((h = Ta(h)), m(p, h, g))
          }
          if (is(h) || Il(h))
            return ((h = Ma(h, p.mode, g, null)), (h.return = p), h)
          if (typeof h.then == 'function') return m(p, tu(h), g)
          if (h.$$typeof === Yr) return m(p, eu(p, h), g)
          nu(p, h)
        }
        return null
      }
      function f(p, h, g, y) {
        var S = h !== null ? h.key : null
        if (
          (typeof g == 'string' && g !== '') ||
          typeof g == 'number' ||
          typeof g == 'bigint'
        )
          return S !== null ? null : l(p, h, '' + g, y)
        if (typeof g == 'object' && g !== null) {
          switch (g.$$typeof) {
            case Yc:
              return g.key === S ? s(p, h, g, y) : null
            case as:
              return g.key === S ? c(p, h, g, y) : null
            case Oo:
              return ((g = Ta(g)), f(p, h, g, y))
          }
          if (is(g) || Il(g)) return S !== null ? null : u(p, h, g, y, null)
          if (typeof g.then == 'function') return f(p, h, tu(g), y)
          if (g.$$typeof === Yr) return f(p, h, eu(p, g), y)
          nu(p, g)
        }
        return null
      }
      function d(p, h, g, y, S) {
        if (
          (typeof y == 'string' && y !== '') ||
          typeof y == 'number' ||
          typeof y == 'bigint'
        )
          return ((p = p.get(g) || null), l(h, p, '' + y, S))
        if (typeof y == 'object' && y !== null) {
          switch (y.$$typeof) {
            case Yc:
              return (
                (p = p.get(y.key === null ? g : y.key) || null),
                s(h, p, y, S)
              )
            case as:
              return (
                (p = p.get(y.key === null ? g : y.key) || null),
                c(h, p, y, S)
              )
            case Oo:
              return ((y = Ta(y)), d(p, h, g, y, S))
          }
          if (is(y) || Il(y))
            return ((p = p.get(g) || null), u(h, p, y, S, null))
          if (typeof y.then == 'function') return d(p, h, g, tu(y), S)
          if (y.$$typeof === Yr) return d(p, h, g, eu(h, y), S)
          nu(h, y)
        }
        return null
      }
      function b(p, h, g, y) {
        for (
          var S = null, R = null, E = h, C = (h = 0), M = null;
          E !== null && C < g.length;
          C++
        ) {
          E.index > C ? ((M = E), (E = null)) : (M = E.sibling)
          var w = f(p, E, g[C], y)
          if (w === null) {
            E === null && (E = M)
            break
          }
          ;(e && E && w.alternate === null && t(p, E),
            (h = a(w, h, C)),
            R === null ? (S = w) : (R.sibling = w),
            (R = w),
            (E = M))
        }
        if (C === g.length) return (n(p, E), W && Fr(p, C), S)
        if (E === null) {
          for (; C < g.length; C++)
            ((E = m(p, g[C], y)),
              E !== null &&
                ((h = a(E, h, C)),
                R === null ? (S = E) : (R.sibling = E),
                (R = E)))
          return (W && Fr(p, C), S)
        }
        for (E = r(E); C < g.length; C++)
          ((M = d(E, p, C, g[C], y)),
            M !== null &&
              (e &&
                M.alternate !== null &&
                E.delete(M.key === null ? C : M.key),
              (h = a(M, h, C)),
              R === null ? (S = M) : (R.sibling = M),
              (R = M)))
        return (
          e &&
            E.forEach(function (_) {
              return t(p, _)
            }),
          W && Fr(p, C),
          S
        )
      }
      function v(p, h, g, y) {
        if (g == null) throw Error(A(151))
        for (
          var S = null, R = null, E = h, C = (h = 0), M = null, w = g.next();
          E !== null && !w.done;
          C++, w = g.next()
        ) {
          E.index > C ? ((M = E), (E = null)) : (M = E.sibling)
          var _ = f(p, E, w.value, y)
          if (_ === null) {
            E === null && (E = M)
            break
          }
          ;(e && E && _.alternate === null && t(p, E),
            (h = a(_, h, C)),
            R === null ? (S = _) : (R.sibling = _),
            (R = _),
            (E = M))
        }
        if (w.done) return (n(p, E), W && Fr(p, C), S)
        if (E === null) {
          for (; !w.done; C++, w = g.next())
            ((w = m(p, w.value, y)),
              w !== null &&
                ((h = a(w, h, C)),
                R === null ? (S = w) : (R.sibling = w),
                (R = w)))
          return (W && Fr(p, C), S)
        }
        for (E = r(E); !w.done; C++, w = g.next())
          ((w = d(E, p, C, w.value, y)),
            w !== null &&
              (e &&
                w.alternate !== null &&
                E.delete(w.key === null ? C : w.key),
              (h = a(w, h, C)),
              R === null ? (S = w) : (R.sibling = w),
              (R = w)))
        return (
          e &&
            E.forEach(function (z) {
              return t(p, z)
            }),
          W && Fr(p, C),
          S
        )
      }
      function x(p, h, g, y) {
        if (
          (typeof g == 'object' &&
            g !== null &&
            g.type === Oi &&
            g.key === null &&
            (g = g.props.children),
          typeof g == 'object' && g !== null)
        ) {
          switch (g.$$typeof) {
            case Yc:
              e: {
                for (var S = g.key; h !== null; ) {
                  if (h.key === S) {
                    if (((S = g.type), S === Oi)) {
                      if (h.tag === 7) {
                        ;(n(p, h.sibling),
                          (y = o(h, g.props.children)),
                          (y.return = p),
                          (p = y))
                        break e
                      }
                    } else if (
                      h.elementType === S ||
                      (typeof S == 'object' &&
                        S !== null &&
                        S.$$typeof === Oo &&
                        Ta(S) === h.type)
                    ) {
                      ;(n(p, h.sibling),
                        (y = o(h, g.props)),
                        es(y, g),
                        (y.return = p),
                        (p = y))
                      break e
                    }
                    n(p, h)
                    break
                  } else t(p, h)
                  h = h.sibling
                }
                g.type === Oi
                  ? ((y = Ma(g.props.children, p.mode, y, g.key)),
                    (y.return = p),
                    (p = y))
                  : ((y = pu(g.type, g.key, g.props, null, p.mode, y)),
                    es(y, g),
                    (y.return = p),
                    (p = y))
              }
              return i(p)
            case as:
              e: {
                for (S = g.key; h !== null; ) {
                  if (h.key === S)
                    if (
                      h.tag === 4 &&
                      h.stateNode.containerInfo === g.containerInfo &&
                      h.stateNode.implementation === g.implementation
                    ) {
                      ;(n(p, h.sibling),
                        (y = o(h, g.children || [])),
                        (y.return = p),
                        (p = y))
                      break e
                    } else {
                      n(p, h)
                      break
                    }
                  else t(p, h)
                  h = h.sibling
                }
                ;((y = Id(g, p.mode, y)), (y.return = p), (p = y))
              }
              return i(p)
            case Oo:
              return ((g = Ta(g)), x(p, h, g, y))
          }
          if (is(g)) return b(p, h, g, y)
          if (Il(g)) {
            if (((S = Il(g)), typeof S != 'function')) throw Error(A(150))
            return ((g = S.call(g)), v(p, h, g, y))
          }
          if (typeof g.then == 'function') return x(p, h, tu(g), y)
          if (g.$$typeof === Yr) return x(p, h, eu(p, g), y)
          nu(p, g)
        }
        return (typeof g == 'string' && g !== '') ||
          typeof g == 'number' ||
          typeof g == 'bigint'
          ? ((g = '' + g),
            h !== null && h.tag === 6
              ? (n(p, h.sibling), (y = o(h, g)), (y.return = p), (p = y))
              : (n(p, h), (y = Wd(g, p.mode, y)), (y.return = p), (p = y)),
            i(p))
          : n(p, h)
      }
      return function (p, h, g, y) {
        try {
          _s = 0
          var S = x(p, h, g, y)
          return ((ki = null), S)
        } catch (E) {
          if (E === il || E === lf) throw E
          var R = dn(29, E, null, p.mode)
          return ((R.lanes = y), (R.return = p), R)
        }
      }
    }
    var La = Pb(!0),
      qb = Pb(!1),
      Mo = !1
    function Lh(e) {
      e.updateQueue = {
        baseState: e.memoizedState,
        firstBaseUpdate: null,
        lastBaseUpdate: null,
        shared: { pending: null, lanes: 0, hiddenCallbacks: null },
        callbacks: null
      }
    }
    function Pp(e, t) {
      ;((e = e.updateQueue),
        t.updateQueue === e &&
          (t.updateQueue = {
            baseState: e.baseState,
            firstBaseUpdate: e.firstBaseUpdate,
            lastBaseUpdate: e.lastBaseUpdate,
            shared: e.shared,
            callbacks: null
          }))
    }
    function $o(e) {
      return { lane: e, tag: 0, payload: null, callback: null, next: null }
    }
    function Po(e, t, n) {
      var r = e.updateQueue
      if (r === null) return null
      if (((r = r.shared), (oe & 2) !== 0)) {
        var o = r.pending
        return (
          o === null ? (t.next = t) : ((t.next = o.next), (o.next = t)),
          (r.pending = t),
          (t = Nu(e)),
          Db(e, null, n),
          t
        )
      }
      return (af(e, r, t, n), Nu(e))
    }
    function ps(e, t, n) {
      if (
        ((t = t.updateQueue),
        t !== null && ((t = t.shared), (n & 4194048) !== 0))
      ) {
        var r = t.lanes
        ;((r &= e.pendingLanes), (n |= r), (t.lanes = n), ib(e, n))
      }
    }
    function ep(e, t) {
      var n = e.updateQueue,
        r = e.alternate
      if (r !== null && ((r = r.updateQueue), n === r)) {
        var o = null,
          a = null
        if (((n = n.firstBaseUpdate), n !== null)) {
          do {
            var i = {
              lane: n.lane,
              tag: n.tag,
              payload: n.payload,
              callback: null,
              next: null
            }
            ;(a === null ? (o = a = i) : (a = a.next = i), (n = n.next))
          } while (n !== null)
          a === null ? (o = a = t) : (a = a.next = t)
        } else o = a = t
        ;((n = {
          baseState: r.baseState,
          firstBaseUpdate: o,
          lastBaseUpdate: a,
          shared: r.shared,
          callbacks: r.callbacks
        }),
          (e.updateQueue = n))
        return
      }
      ;((e = n.lastBaseUpdate),
        e === null ? (n.firstBaseUpdate = t) : (e.next = t),
        (n.lastBaseUpdate = t))
    }
    var qp = !1
    function hs() {
      if (qp) {
        var e = qi
        if (e !== null) throw e
      }
    }
    function gs(e, t, n, r) {
      qp = !1
      var o = e.updateQueue
      Mo = !1
      var a = o.firstBaseUpdate,
        i = o.lastBaseUpdate,
        l = o.shared.pending
      if (l !== null) {
        o.shared.pending = null
        var s = l,
          c = s.next
        ;((s.next = null), i === null ? (a = c) : (i.next = c), (i = s))
        var u = e.alternate
        u !== null &&
          ((u = u.updateQueue),
          (l = u.lastBaseUpdate),
          l !== i &&
            (l === null ? (u.firstBaseUpdate = c) : (l.next = c),
            (u.lastBaseUpdate = s)))
      }
      if (a !== null) {
        var m = o.baseState
        ;((i = 0), (u = c = s = null), (l = a))
        do {
          var f = l.lane & -536870913,
            d = f !== l.lane
          if (d ? (Q & f) === f : (r & f) === f) {
            ;(f !== 0 && f === Qi && (qp = !0),
              u !== null &&
                (u = u.next =
                  {
                    lane: 0,
                    tag: l.tag,
                    payload: l.payload,
                    callback: null,
                    next: null
                  }))
            e: {
              var b = e,
                v = l
              f = t
              var x = n
              switch (v.tag) {
                case 1:
                  if (((b = v.payload), typeof b == 'function')) {
                    m = b.call(x, m, f)
                    break e
                  }
                  m = b
                  break e
                case 3:
                  b.flags = (b.flags & -65537) | 128
                case 0:
                  if (
                    ((b = v.payload),
                    (f = typeof b == 'function' ? b.call(x, m, f) : b),
                    f == null)
                  )
                    break e
                  m = Oe({}, m, f)
                  break e
                case 2:
                  Mo = !0
              }
            }
            ;((f = l.callback),
              f !== null &&
                ((e.flags |= 64),
                d && (e.flags |= 8192),
                (d = o.callbacks),
                d === null ? (o.callbacks = [f]) : d.push(f)))
          } else
            ((d = {
              lane: f,
              tag: l.tag,
              payload: l.payload,
              callback: l.callback,
              next: null
            }),
              u === null ? ((c = u = d), (s = m)) : (u = u.next = d),
              (i |= f))
          if (((l = l.next), l === null)) {
            if (((l = o.shared.pending), l === null)) break
            ;((d = l),
              (l = d.next),
              (d.next = null),
              (o.lastBaseUpdate = d),
              (o.shared.pending = null))
          }
        } while (!0)
        ;(u === null && (s = m),
          (o.baseState = s),
          (o.firstBaseUpdate = c),
          (o.lastBaseUpdate = u),
          a === null && (o.shared.lanes = 0),
          (Zo |= i),
          (e.lanes = i),
          (e.memoizedState = m))
      }
    }
    function kb(e, t) {
      if (typeof e != 'function') throw Error(A(191, e))
      e.call(t)
    }
    function Fb(e, t) {
      var n = e.callbacks
      if (n !== null)
        for (e.callbacks = null, e = 0; e < n.length; e++) kb(n[e], t)
    }
    var Zi = Cr(null),
      Hu = Cr(0)
    function J1(e, t) {
      ;((e = no), be(Hu, e), be(Zi, t), (no = e | t.baseLanes))
    }
    function kp() {
      ;(be(Hu, no), be(Zi, Zi.current))
    }
    function Hh() {
      ;((no = Hu.current), yt(Zi), yt(Hu))
    }
    var Sn = Cr(null),
      jn = null
    function wo(e) {
      var t = e.alternate
      ;(be(Xe, Xe.current & 1),
        be(Sn, e),
        jn === null &&
          (t === null || Zi.current !== null || t.memoizedState !== null) &&
          (jn = e))
    }
    function Fp(e) {
      ;(be(Xe, Xe.current), be(Sn, e), jn === null && (jn = e))
    }
    function Xb(e) {
      e.tag === 22
        ? (be(Xe, Xe.current), be(Sn, e), jn === null && (jn = e))
        : No(e)
    }
    function No() {
      ;(be(Xe, Xe.current), be(Sn, Sn.current))
    }
    function mn(e) {
      ;(yt(Sn), jn === e && (jn = null), yt(Xe))
    }
    var Xe = Cr(0)
    function Vu(e) {
      for (var t = e; t !== null; ) {
        if (t.tag === 13) {
          var n = t.memoizedState
          if (n !== null && ((n = n.dehydrated), n === null || ch(n) || uh(n)))
            return t
        } else if (
          t.tag === 19 &&
          (t.memoizedProps.revealOrder === 'forwards' ||
            t.memoizedProps.revealOrder === 'backwards' ||
            t.memoizedProps.revealOrder === 'unstable_legacy-backwards' ||
            t.memoizedProps.revealOrder === 'together')
        ) {
          if ((t.flags & 128) !== 0) return t
        } else if (t.child !== null) {
          ;((t.child.return = t), (t = t.child))
          continue
        }
        if (t === e) break
        for (; t.sibling === null; ) {
          if (t.return === null || t.return === e) return null
          t = t.return
        }
        ;((t.sibling.return = t.return), (t = t.sibling))
      }
      return null
    }
    var Jr = 0,
      $ = null,
      fe = null,
      Ie = null,
      Uu = !1,
      Fi = !1,
      Ha = !1,
      Bu = 0,
      ws = 0,
      Xi = null,
      QO = 0
    function Be() {
      throw Error(A(321))
    }
    function Vh(e, t) {
      if (t === null) return !1
      for (var n = 0; n < t.length && n < e.length; n++)
        if (!bn(e[n], t[n])) return !1
      return !0
    }
    function Uh(e, t, n, r, o, a) {
      return (
        (Jr = a),
        ($ = t),
        (t.memoizedState = null),
        (t.updateQueue = null),
        (t.lanes = 0),
        (H.H = e === null || e.memoizedState === null ? ES : Kh),
        (Ha = !1),
        (a = n(r, o)),
        (Ha = !1),
        Fi && (a = Gb(t, n, r, o)),
        Yb(e),
        a
      )
    }
    function Yb(e) {
      H.H = Ns
      var t = fe !== null && fe.next !== null
      if (((Jr = 0), (Ie = fe = $ = null), (Uu = !1), (ws = 0), (Xi = null), t))
        throw Error(A(300))
      e === null ||
        tt ||
        ((e = e.dependencies), e !== null && Du(e) && (tt = !0))
    }
    function Gb(e, t, n, r) {
      $ = e
      var o = 0
      do {
        if ((Fi && (Xi = null), (ws = 0), (Fi = !1), 25 <= o))
          throw Error(A(301))
        if (((o += 1), (Ie = fe = null), e.updateQueue != null)) {
          var a = e.updateQueue
          ;((a.lastEffect = null),
            (a.events = null),
            (a.stores = null),
            a.memoCache != null && (a.memoCache.index = 0))
        }
        ;((H.H = CS), (a = t(n, r)))
      } while (Fi)
      return a
    }
    function ZO() {
      var e = H.H,
        t = e.useState()[0]
      return (
        (t = typeof t.then == 'function' ? Fs(t) : t),
        (e = e.useState()[0]),
        (fe !== null ? fe.memoizedState : null) !== e && ($.flags |= 1024),
        t
      )
    }
    function Bh() {
      var e = Bu !== 0
      return ((Bu = 0), e)
    }
    function jh(e, t, n) {
      ;((t.updateQueue = e.updateQueue), (t.flags &= -2053), (e.lanes &= ~n))
    }
    function $h(e) {
      if (Uu) {
        for (e = e.memoizedState; e !== null; ) {
          var t = e.queue
          ;(t !== null && (t.pending = null), (e = e.next))
        }
        Uu = !1
      }
      ;((Jr = 0), (Ie = fe = $ = null), (Fi = !1), (ws = Bu = 0), (Xi = null))
    }
    function Pt() {
      var e = {
        memoizedState: null,
        baseState: null,
        baseQueue: null,
        queue: null,
        next: null
      }
      return (Ie === null ? ($.memoizedState = Ie = e) : (Ie = Ie.next = e), Ie)
    }
    function Ye() {
      if (fe === null) {
        var e = $.alternate
        e = e !== null ? e.memoizedState : null
      } else e = fe.next
      var t = Ie === null ? $.memoizedState : Ie.next
      if (t !== null) ((Ie = t), (fe = e))
      else {
        if (e === null)
          throw $.alternate === null ? Error(A(467)) : Error(A(310))
        ;((fe = e),
          (e = {
            memoizedState: fe.memoizedState,
            baseState: fe.baseState,
            baseQueue: fe.baseQueue,
            queue: fe.queue,
            next: null
          }),
          Ie === null ? ($.memoizedState = Ie = e) : (Ie = Ie.next = e))
      }
      return Ie
    }
    function sf() {
      return { lastEffect: null, events: null, stores: null, memoCache: null }
    }
    function Fs(e) {
      var t = ws
      return (
        (ws += 1),
        Xi === null && (Xi = []),
        (e = $b(Xi, e, t)),
        (t = $),
        (Ie === null ? t.memoizedState : Ie.next) === null &&
          ((t = t.alternate),
          (H.H = t === null || t.memoizedState === null ? ES : Kh)),
        e
      )
    }
    function cf(e) {
      if (e !== null && typeof e == 'object') {
        if (typeof e.then == 'function') return Fs(e)
        if (e.$$typeof === Yr) return Mt(e)
      }
      throw Error(A(438, String(e)))
    }
    function Ph(e) {
      var t = null,
        n = $.updateQueue
      if ((n !== null && (t = n.memoCache), t == null)) {
        var r = $.alternate
        r !== null &&
          ((r = r.updateQueue),
          r !== null &&
            ((r = r.memoCache),
            r != null &&
              (t = {
                data: r.data.map(function (o) {
                  return o.slice()
                }),
                index: 0
              })))
      }
      if (
        (t == null && (t = { data: [], index: 0 }),
        n === null && ((n = sf()), ($.updateQueue = n)),
        (n.memoCache = t),
        (n = t.data[t.index]),
        n === void 0)
      )
        for (n = t.data[t.index] = Array(e), r = 0; r < e; r++) n[r] = HA
      return (t.index++, n)
    }
    function eo(e, t) {
      return typeof t == 'function' ? t(e) : t
    }
    function gu(e) {
      var t = Ye()
      return qh(t, fe, e)
    }
    function qh(e, t, n) {
      var r = e.queue
      if (r === null) throw Error(A(311))
      r.lastRenderedReducer = n
      var o = e.baseQueue,
        a = r.pending
      if (a !== null) {
        if (o !== null) {
          var i = o.next
          ;((o.next = a.next), (a.next = i))
        }
        ;((t.baseQueue = o = a), (r.pending = null))
      }
      if (((a = e.baseState), o === null)) e.memoizedState = a
      else {
        t = o.next
        var l = (i = null),
          s = null,
          c = t,
          u = !1
        do {
          var m = c.lane & -536870913
          if (m !== c.lane ? (Q & m) === m : (Jr & m) === m) {
            var f = c.revertLane
            if (f === 0)
              (s !== null &&
                (s = s.next =
                  {
                    lane: 0,
                    revertLane: 0,
                    gesture: null,
                    action: c.action,
                    hasEagerState: c.hasEagerState,
                    eagerState: c.eagerState,
                    next: null
                  }),
                m === Qi && (u = !0))
            else if ((Jr & f) === f) {
              ;((c = c.next), f === Qi && (u = !0))
              continue
            } else
              ((m = {
                lane: 0,
                revertLane: c.revertLane,
                gesture: null,
                action: c.action,
                hasEagerState: c.hasEagerState,
                eagerState: c.eagerState,
                next: null
              }),
                s === null ? ((l = s = m), (i = a)) : (s = s.next = m),
                ($.lanes |= f),
                (Zo |= f))
            ;((m = c.action),
              Ha && n(a, m),
              (a = c.hasEagerState ? c.eagerState : n(a, m)))
          } else
            ((f = {
              lane: m,
              revertLane: c.revertLane,
              gesture: c.gesture,
              action: c.action,
              hasEagerState: c.hasEagerState,
              eagerState: c.eagerState,
              next: null
            }),
              s === null ? ((l = s = f), (i = a)) : (s = s.next = f),
              ($.lanes |= m),
              (Zo |= m))
          c = c.next
        } while (c !== null && c !== t)
        if (
          (s === null ? (i = a) : (s.next = l),
          !bn(a, e.memoizedState) && ((tt = !0), u && ((n = qi), n !== null)))
        )
          throw n
        ;((e.memoizedState = a),
          (e.baseState = i),
          (e.baseQueue = s),
          (r.lastRenderedState = a))
      }
      return (o === null && (r.lanes = 0), [e.memoizedState, r.dispatch])
    }
    function tp(e) {
      var t = Ye(),
        n = t.queue
      if (n === null) throw Error(A(311))
      n.lastRenderedReducer = e
      var r = n.dispatch,
        o = n.pending,
        a = t.memoizedState
      if (o !== null) {
        n.pending = null
        var i = (o = o.next)
        do ((a = e(a, i.action)), (i = i.next))
        while (i !== o)
        ;(bn(a, t.memoizedState) || (tt = !0),
          (t.memoizedState = a),
          t.baseQueue === null && (t.baseState = a),
          (n.lastRenderedState = a))
      }
      return [a, r]
    }
    function Kb(e, t, n) {
      var r = $,
        o = Ye(),
        a = W
      if (a) {
        if (n === void 0) throw Error(A(407))
        n = n()
      } else n = t()
      var i = !bn((fe || o).memoizedState, n)
      if (
        (i && ((o.memoizedState = n), (tt = !0)),
        (o = o.queue),
        kh(Wb.bind(null, r, o, e), [e]),
        o.getSnapshot !== t || i || (Ie !== null && Ie.memoizedState.tag & 1))
      ) {
        if (
          ((r.flags |= 2048),
          Wi(9, { destroy: void 0 }, Zb.bind(null, r, o, n, t), null),
          ye === null)
        )
          throw Error(A(349))
        a || (Jr & 127) !== 0 || Qb(r, t, n)
      }
      return n
    }
    function Qb(e, t, n) {
      ;((e.flags |= 16384),
        (e = { getSnapshot: t, value: n }),
        (t = $.updateQueue),
        t === null
          ? ((t = sf()), ($.updateQueue = t), (t.stores = [e]))
          : ((n = t.stores), n === null ? (t.stores = [e]) : n.push(e)))
    }
    function Zb(e, t, n, r) {
      ;((t.value = n), (t.getSnapshot = r), Ib(t) && Jb(e))
    }
    function Wb(e, t, n) {
      return n(function () {
        Ib(t) && Jb(e)
      })
    }
    function Ib(e) {
      var t = e.getSnapshot
      e = e.value
      try {
        var n = t()
        return !bn(e, n)
      } catch {
        return !0
      }
    }
    function Jb(e) {
      var t = $a(e, 2)
      t !== null && It(t, e, 2)
    }
    function Xp(e) {
      var t = Pt()
      if (typeof e == 'function') {
        var n = e
        if (((e = n()), Ha)) {
          Do(!0)
          try {
            n()
          } finally {
            Do(!1)
          }
        }
      }
      return (
        (t.memoizedState = t.baseState = e),
        (t.queue = {
          pending: null,
          lanes: 0,
          dispatch: null,
          lastRenderedReducer: eo,
          lastRenderedState: e
        }),
        t
      )
    }
    function eS(e, t, n, r) {
      return ((e.baseState = n), qh(e, fe, typeof r == 'function' ? r : eo))
    }
    function WO(e, t, n, r, o) {
      if (ff(e)) throw Error(A(485))
      if (((e = t.action), e !== null)) {
        var a = {
          payload: o,
          action: e,
          next: null,
          isTransition: !0,
          status: 'pending',
          value: null,
          reason: null,
          listeners: [],
          then: function (i) {
            a.listeners.push(i)
          }
        }
        ;(H.T !== null ? n(!0) : (a.isTransition = !1),
          r(a),
          (n = t.pending),
          n === null
            ? ((a.next = t.pending = a), tS(t, a))
            : ((a.next = n.next), (t.pending = n.next = a)))
      }
    }
    function tS(e, t) {
      var n = t.action,
        r = t.payload,
        o = e.state
      if (t.isTransition) {
        var a = H.T,
          i = {}
        H.T = i
        try {
          var l = n(o, r),
            s = H.S
          ;(s !== null && s(i, l), ev(e, t, l))
        } catch (c) {
          Yp(e, t, c)
        } finally {
          ;(a !== null && i.types !== null && (a.types = i.types), (H.T = a))
        }
      } else
        try {
          ;((a = n(o, r)), ev(e, t, a))
        } catch (c) {
          Yp(e, t, c)
        }
    }
    function ev(e, t, n) {
      n !== null && typeof n == 'object' && typeof n.then == 'function'
        ? n.then(
            function (r) {
              tv(e, t, r)
            },
            function (r) {
              return Yp(e, t, r)
            }
          )
        : tv(e, t, n)
    }
    function tv(e, t, n) {
      ;((t.status = 'fulfilled'),
        (t.value = n),
        nS(t),
        (e.state = n),
        (t = e.pending),
        t !== null &&
          ((n = t.next),
          n === t
            ? (e.pending = null)
            : ((n = n.next), (t.next = n), tS(e, n))))
    }
    function Yp(e, t, n) {
      var r = e.pending
      if (((e.pending = null), r !== null)) {
        r = r.next
        do ((t.status = 'rejected'), (t.reason = n), nS(t), (t = t.next))
        while (t !== r)
      }
      e.action = null
    }
    function nS(e) {
      e = e.listeners
      for (var t = 0; t < e.length; t++) (0, e[t])()
    }
    function rS(e, t) {
      return t
    }
    function nv(e, t) {
      if (W) {
        var n = ye.formState
        if (n !== null) {
          e: {
            var r = $
            if (W) {
              if (Ae) {
                t: {
                  for (var o = Ae, a = Bn; o.nodeType !== 8; ) {
                    if (!a) {
                      o = null
                      break t
                    }
                    if (((o = $n(o.nextSibling)), o === null)) {
                      o = null
                      break t
                    }
                  }
                  ;((a = o.data), (o = a === 'F!' || a === 'F' ? o : null))
                }
                if (o) {
                  ;((Ae = $n(o.nextSibling)), (r = o.data === 'F!'))
                  break e
                }
              }
              Ko(r)
            }
            r = !1
          }
          r && (t = n[0])
        }
      }
      return (
        (n = Pt()),
        (n.memoizedState = n.baseState = t),
        (r = {
          pending: null,
          lanes: 0,
          dispatch: null,
          lastRenderedReducer: rS,
          lastRenderedState: t
        }),
        (n.queue = r),
        (n = bS.bind(null, $, r)),
        (r.dispatch = n),
        (r = Xp(!1)),
        (a = Gh.bind(null, $, !1, r.queue)),
        (r = Pt()),
        (o = { state: t, dispatch: null, action: e, pending: null }),
        (r.queue = o),
        (n = WO.bind(null, $, o, a, n)),
        (o.dispatch = n),
        (r.memoizedState = e),
        [t, n, !1]
      )
    }
    function rv(e) {
      var t = Ye()
      return oS(t, fe, e)
    }
    function oS(e, t, n) {
      if (
        ((t = qh(e, t, rS)[0]),
        (e = gu(eo)[0]),
        typeof t == 'object' && t !== null && typeof t.then == 'function')
      )
        try {
          var r = Fs(t)
        } catch (i) {
          throw i === il ? lf : i
        }
      else r = t
      t = Ye()
      var o = t.queue,
        a = o.dispatch
      return (
        n !== t.memoizedState &&
          (($.flags |= 2048),
          Wi(9, { destroy: void 0 }, IO.bind(null, o, n), null)),
        [r, a, e]
      )
    }
    function IO(e, t) {
      e.action = t
    }
    function ov(e) {
      var t = Ye(),
        n = fe
      if (n !== null) return oS(t, n, e)
      ;(Ye(), (t = t.memoizedState), (n = Ye()))
      var r = n.queue.dispatch
      return ((n.memoizedState = e), [t, r, !1])
    }
    function Wi(e, t, n, r) {
      return (
        (e = { tag: e, create: n, deps: r, inst: t, next: null }),
        (t = $.updateQueue),
        t === null && ((t = sf()), ($.updateQueue = t)),
        (n = t.lastEffect),
        n === null
          ? (t.lastEffect = e.next = e)
          : ((r = n.next), (n.next = e), (e.next = r), (t.lastEffect = e)),
        e
      )
    }
    function aS() {
      return Ye().memoizedState
    }
    function yu(e, t, n, r) {
      var o = Pt()
      ;(($.flags |= e),
        (o.memoizedState = Wi(
          1 | t,
          { destroy: void 0 },
          n,
          r === void 0 ? null : r
        )))
    }
    function uf(e, t, n, r) {
      var o = Ye()
      r = r === void 0 ? null : r
      var a = o.memoizedState.inst
      fe !== null && r !== null && Vh(r, fe.memoizedState.deps)
        ? (o.memoizedState = Wi(t, a, n, r))
        : (($.flags |= e), (o.memoizedState = Wi(1 | t, a, n, r)))
    }
    function av(e, t) {
      yu(8390656, 8, e, t)
    }
    function kh(e, t) {
      uf(2048, 8, e, t)
    }
    function JO(e) {
      $.flags |= 4
      var t = $.updateQueue
      if (t === null) ((t = sf()), ($.updateQueue = t), (t.events = [e]))
      else {
        var n = t.events
        n === null ? (t.events = [e]) : n.push(e)
      }
    }
    function iS(e) {
      var t = Ye().memoizedState
      return (
        JO({ ref: t, nextImpl: e }),
        function () {
          if ((oe & 2) !== 0) throw Error(A(440))
          return t.impl.apply(void 0, arguments)
        }
      )
    }
    function lS(e, t) {
      return uf(4, 2, e, t)
    }
    function sS(e, t) {
      return uf(4, 4, e, t)
    }
    function cS(e, t) {
      if (typeof t == 'function') {
        e = e()
        var n = t(e)
        return function () {
          typeof n == 'function' ? n() : t(null)
        }
      }
      if (t != null)
        return (
          (e = e()),
          (t.current = e),
          function () {
            t.current = null
          }
        )
    }
    function uS(e, t, n) {
      ;((n = n != null ? n.concat([e]) : null),
        uf(4, 4, cS.bind(null, t, e), n))
    }
    function Fh() {}
    function fS(e, t) {
      var n = Ye()
      t = t === void 0 ? null : t
      var r = n.memoizedState
      return t !== null && Vh(t, r[1]) ? r[0] : ((n.memoizedState = [e, t]), e)
    }
    function mS(e, t) {
      var n = Ye()
      t = t === void 0 ? null : t
      var r = n.memoizedState
      if (t !== null && Vh(t, r[1])) return r[0]
      if (((r = e()), Ha)) {
        Do(!0)
        try {
          e()
        } finally {
          Do(!1)
        }
      }
      return ((n.memoizedState = [r, t]), r)
    }
    function Xh(e, t, n) {
      return n === void 0 || ((Jr & 1073741824) !== 0 && (Q & 261930) === 0)
        ? (e.memoizedState = t)
        : ((e.memoizedState = n), (e = ex()), ($.lanes |= e), (Zo |= e), n)
    }
    function dS(e, t, n, r) {
      return bn(n, t)
        ? n
        : Zi.current !== null
          ? ((e = Xh(e, n, r)), bn(e, t) || (tt = !0), e)
          : (Jr & 42) === 0 || ((Jr & 1073741824) !== 0 && (Q & 261930) === 0)
            ? ((tt = !0), (e.memoizedState = n))
            : ((e = ex()), ($.lanes |= e), (Zo |= e), t)
    }
    function pS(e, t, n, r, o) {
      var a = ae.p
      ae.p = a !== 0 && 8 > a ? a : 8
      var i = H.T,
        l = {}
      ;((H.T = l), Gh(e, !1, t, n))
      try {
        var s = o(),
          c = H.S
        if (
          (c !== null && c(l, s),
          s !== null && typeof s == 'object' && typeof s.then == 'function')
        ) {
          var u = KO(s, r)
          ys(e, t, u, vn(e))
        } else ys(e, t, r, vn(e))
      } catch (m) {
        ys(e, t, { then: function () {}, status: 'rejected', reason: m }, vn())
      } finally {
        ;((ae.p = a),
          i !== null && l.types !== null && (i.types = l.types),
          (H.T = i))
      }
    }
    function eM() {}
    function Gp(e, t, n, r) {
      if (e.tag !== 5) throw Error(A(476))
      var o = hS(e).queue
      pS(
        e,
        o,
        t,
        Oa,
        n === null
          ? eM
          : function () {
              return (gS(e), n(r))
            }
      )
    }
    function hS(e) {
      var t = e.memoizedState
      if (t !== null) return t
      t = {
        memoizedState: Oa,
        baseState: Oa,
        baseQueue: null,
        queue: {
          pending: null,
          lanes: 0,
          dispatch: null,
          lastRenderedReducer: eo,
          lastRenderedState: Oa
        },
        next: null
      }
      var n = {}
      return (
        (t.next = {
          memoizedState: n,
          baseState: n,
          baseQueue: null,
          queue: {
            pending: null,
            lanes: 0,
            dispatch: null,
            lastRenderedReducer: eo,
            lastRenderedState: n
          },
          next: null
        }),
        (e.memoizedState = t),
        (e = e.alternate),
        e !== null && (e.memoizedState = t),
        t
      )
    }
    function gS(e) {
      var t = hS(e)
      ;(t.next === null && (t = e.alternate.memoizedState),
        ys(e, t.next.queue, {}, vn()))
    }
    function Yh() {
      return Mt(Ls)
    }
    function yS() {
      return Ye().memoizedState
    }
    function vS() {
      return Ye().memoizedState
    }
    function tM(e) {
      for (var t = e.return; t !== null; ) {
        switch (t.tag) {
          case 24:
          case 3:
            var n = vn()
            e = $o(n)
            var r = Po(t, e, n)
            ;(r !== null && (It(r, t, n), ps(r, t, n)),
              (t = { cache: Nh() }),
              (e.payload = t))
            return
        }
        t = t.return
      }
    }
    function nM(e, t, n) {
      var r = vn()
      ;((n = {
        lane: r,
        revertLane: 0,
        gesture: null,
        action: n,
        hasEagerState: !1,
        eagerState: null,
        next: null
      }),
        ff(e)
          ? SS(t, n)
          : ((n = Oh(e, t, n, r)), n !== null && (It(n, e, r), xS(n, t, r))))
    }
    function bS(e, t, n) {
      var r = vn()
      ys(e, t, n, r)
    }
    function ys(e, t, n, r) {
      var o = {
        lane: r,
        revertLane: 0,
        gesture: null,
        action: n,
        hasEagerState: !1,
        eagerState: null,
        next: null
      }
      if (ff(e)) SS(t, o)
      else {
        var a = e.alternate
        if (
          e.lanes === 0 &&
          (a === null || a.lanes === 0) &&
          ((a = t.lastRenderedReducer), a !== null)
        )
          try {
            var i = t.lastRenderedState,
              l = a(i, n)
            if (((o.hasEagerState = !0), (o.eagerState = l), bn(l, i)))
              return (af(e, t, o, 0), ye === null && of(), !1)
          } catch {}
        if (((n = Oh(e, t, o, r)), n !== null))
          return (It(n, e, r), xS(n, t, r), !0)
      }
      return !1
    }
    function Gh(e, t, n, r) {
      if (
        ((r = {
          lane: 2,
          revertLane: ng(),
          gesture: null,
          action: r,
          hasEagerState: !1,
          eagerState: null,
          next: null
        }),
        ff(e))
      ) {
        if (t) throw Error(A(479))
      } else ((t = Oh(e, n, r, 2)), t !== null && It(t, e, 2))
    }
    function ff(e) {
      var t = e.alternate
      return e === $ || (t !== null && t === $)
    }
    function SS(e, t) {
      Fi = Uu = !0
      var n = e.pending
      ;(n === null ? (t.next = t) : ((t.next = n.next), (n.next = t)),
        (e.pending = t))
    }
    function xS(e, t, n) {
      if ((n & 4194048) !== 0) {
        var r = t.lanes
        ;((r &= e.pendingLanes), (n |= r), (t.lanes = n), ib(e, n))
      }
    }
    var Ns = {
      readContext: Mt,
      use: cf,
      useCallback: Be,
      useContext: Be,
      useEffect: Be,
      useImperativeHandle: Be,
      useLayoutEffect: Be,
      useInsertionEffect: Be,
      useMemo: Be,
      useReducer: Be,
      useRef: Be,
      useState: Be,
      useDebugValue: Be,
      useDeferredValue: Be,
      useTransition: Be,
      useSyncExternalStore: Be,
      useId: Be,
      useHostTransitionStatus: Be,
      useFormState: Be,
      useActionState: Be,
      useOptimistic: Be,
      useMemoCache: Be,
      useCacheRefresh: Be
    }
    Ns.useEffectEvent = Be
    var ES = {
        readContext: Mt,
        use: cf,
        useCallback: function (e, t) {
          return ((Pt().memoizedState = [e, t === void 0 ? null : t]), e)
        },
        useContext: Mt,
        useEffect: av,
        useImperativeHandle: function (e, t, n) {
          ;((n = n != null ? n.concat([e]) : null),
            yu(4194308, 4, cS.bind(null, t, e), n))
        },
        useLayoutEffect: function (e, t) {
          return yu(4194308, 4, e, t)
        },
        useInsertionEffect: function (e, t) {
          yu(4, 2, e, t)
        },
        useMemo: function (e, t) {
          var n = Pt()
          t = t === void 0 ? null : t
          var r = e()
          if (Ha) {
            Do(!0)
            try {
              e()
            } finally {
              Do(!1)
            }
          }
          return ((n.memoizedState = [r, t]), r)
        },
        useReducer: function (e, t, n) {
          var r = Pt()
          if (n !== void 0) {
            var o = n(t)
            if (Ha) {
              Do(!0)
              try {
                n(t)
              } finally {
                Do(!1)
              }
            }
          } else o = t
          return (
            (r.memoizedState = r.baseState = o),
            (e = {
              pending: null,
              lanes: 0,
              dispatch: null,
              lastRenderedReducer: e,
              lastRenderedState: o
            }),
            (r.queue = e),
            (e = e.dispatch = nM.bind(null, $, e)),
            [r.memoizedState, e]
          )
        },
        useRef: function (e) {
          var t = Pt()
          return ((e = { current: e }), (t.memoizedState = e))
        },
        useState: function (e) {
          e = Xp(e)
          var t = e.queue,
            n = bS.bind(null, $, t)
          return ((t.dispatch = n), [e.memoizedState, n])
        },
        useDebugValue: Fh,
        useDeferredValue: function (e, t) {
          var n = Pt()
          return Xh(n, e, t)
        },
        useTransition: function () {
          var e = Xp(!1)
          return (
            (e = pS.bind(null, $, e.queue, !0, !1)),
            (Pt().memoizedState = e),
            [!1, e]
          )
        },
        useSyncExternalStore: function (e, t, n) {
          var r = $,
            o = Pt()
          if (W) {
            if (n === void 0) throw Error(A(407))
            n = n()
          } else {
            if (((n = t()), ye === null)) throw Error(A(349))
            ;(Q & 127) !== 0 || Qb(r, t, n)
          }
          o.memoizedState = n
          var a = { value: n, getSnapshot: t }
          return (
            (o.queue = a),
            av(Wb.bind(null, r, a, e), [e]),
            (r.flags |= 2048),
            Wi(9, { destroy: void 0 }, Zb.bind(null, r, a, n, t), null),
            n
          )
        },
        useId: function () {
          var e = Pt(),
            t = ye.identifierPrefix
          if (W) {
            var n = Sr,
              r = br
            ;((n = (r & ~(1 << (32 - yn(r) - 1))).toString(32) + n),
              (t = '_' + t + 'R_' + n),
              (n = Bu++),
              0 < n && (t += 'H' + n.toString(32)),
              (t += '_'))
          } else ((n = QO++), (t = '_' + t + 'r_' + n.toString(32) + '_'))
          return (e.memoizedState = t)
        },
        useHostTransitionStatus: Yh,
        useFormState: nv,
        useActionState: nv,
        useOptimistic: function (e) {
          var t = Pt()
          t.memoizedState = t.baseState = e
          var n = {
            pending: null,
            lanes: 0,
            dispatch: null,
            lastRenderedReducer: null,
            lastRenderedState: null
          }
          return (
            (t.queue = n),
            (t = Gh.bind(null, $, !0, n)),
            (n.dispatch = t),
            [e, t]
          )
        },
        useMemoCache: Ph,
        useCacheRefresh: function () {
          return (Pt().memoizedState = tM.bind(null, $))
        },
        useEffectEvent: function (e) {
          var t = Pt(),
            n = { impl: e }
          return (
            (t.memoizedState = n),
            function () {
              if ((oe & 2) !== 0) throw Error(A(440))
              return n.impl.apply(void 0, arguments)
            }
          )
        }
      },
      Kh = {
        readContext: Mt,
        use: cf,
        useCallback: fS,
        useContext: Mt,
        useEffect: kh,
        useImperativeHandle: uS,
        useInsertionEffect: lS,
        useLayoutEffect: sS,
        useMemo: mS,
        useReducer: gu,
        useRef: aS,
        useState: function () {
          return gu(eo)
        },
        useDebugValue: Fh,
        useDeferredValue: function (e, t) {
          var n = Ye()
          return dS(n, fe.memoizedState, e, t)
        },
        useTransition: function () {
          var e = gu(eo)[0],
            t = Ye().memoizedState
          return [typeof e == 'boolean' ? e : Fs(e), t]
        },
        useSyncExternalStore: Kb,
        useId: yS,
        useHostTransitionStatus: Yh,
        useFormState: rv,
        useActionState: rv,
        useOptimistic: function (e, t) {
          var n = Ye()
          return eS(n, fe, e, t)
        },
        useMemoCache: Ph,
        useCacheRefresh: vS
      }
    Kh.useEffectEvent = iS
    var CS = {
      readContext: Mt,
      use: cf,
      useCallback: fS,
      useContext: Mt,
      useEffect: kh,
      useImperativeHandle: uS,
      useInsertionEffect: lS,
      useLayoutEffect: sS,
      useMemo: mS,
      useReducer: tp,
      useRef: aS,
      useState: function () {
        return tp(eo)
      },
      useDebugValue: Fh,
      useDeferredValue: function (e, t) {
        var n = Ye()
        return fe === null ? Xh(n, e, t) : dS(n, fe.memoizedState, e, t)
      },
      useTransition: function () {
        var e = tp(eo)[0],
          t = Ye().memoizedState
        return [typeof e == 'boolean' ? e : Fs(e), t]
      },
      useSyncExternalStore: Kb,
      useId: yS,
      useHostTransitionStatus: Yh,
      useFormState: ov,
      useActionState: ov,
      useOptimistic: function (e, t) {
        var n = Ye()
        return fe !== null
          ? eS(n, fe, e, t)
          : ((n.baseState = e), [e, n.queue.dispatch])
      },
      useMemoCache: Ph,
      useCacheRefresh: vS
    }
    CS.useEffectEvent = iS
    function np(e, t, n, r) {
      ;((t = e.memoizedState),
        (n = n(r, t)),
        (n = n == null ? t : Oe({}, t, n)),
        (e.memoizedState = n),
        e.lanes === 0 && (e.updateQueue.baseState = n))
    }
    var Kp = {
      enqueueSetState: function (e, t, n) {
        e = e._reactInternals
        var r = vn(),
          o = $o(r)
        ;((o.payload = t),
          n != null && (o.callback = n),
          (t = Po(e, o, r)),
          t !== null && (It(t, e, r), ps(t, e, r)))
      },
      enqueueReplaceState: function (e, t, n) {
        e = e._reactInternals
        var r = vn(),
          o = $o(r)
        ;((o.tag = 1),
          (o.payload = t),
          n != null && (o.callback = n),
          (t = Po(e, o, r)),
          t !== null && (It(t, e, r), ps(t, e, r)))
      },
      enqueueForceUpdate: function (e, t) {
        e = e._reactInternals
        var n = vn(),
          r = $o(n)
        ;((r.tag = 2),
          t != null && (r.callback = t),
          (t = Po(e, r, n)),
          t !== null && (It(t, e, n), ps(t, e, n)))
      }
    }
    function iv(e, t, n, r, o, a, i) {
      return (
        (e = e.stateNode),
        typeof e.shouldComponentUpdate == 'function'
          ? e.shouldComponentUpdate(r, a, i)
          : t.prototype && t.prototype.isPureReactComponent
            ? !As(n, r) || !As(o, a)
            : !0
      )
    }
    function lv(e, t, n, r) {
      ;((e = t.state),
        typeof t.componentWillReceiveProps == 'function' &&
          t.componentWillReceiveProps(n, r),
        typeof t.UNSAFE_componentWillReceiveProps == 'function' &&
          t.UNSAFE_componentWillReceiveProps(n, r),
        t.state !== e && Kp.enqueueReplaceState(t, t.state, null))
    }
    function Va(e, t) {
      var n = t
      if ('ref' in t) {
        n = {}
        for (var r in t) r !== 'ref' && (n[r] = t[r])
      }
      if ((e = e.defaultProps)) {
        n === t && (n = Oe({}, n))
        for (var o in e) n[o] === void 0 && (n[o] = e[o])
      }
      return n
    }
    function RS(e) {
      wu(e)
    }
    function TS(e) {
      console.error(e)
    }
    function AS(e) {
      wu(e)
    }
    function ju(e, t) {
      try {
        var n = e.onUncaughtError
        n(t.value, { componentStack: t.stack })
      } catch (r) {
        setTimeout(function () {
          throw r
        })
      }
    }
    function sv(e, t, n) {
      try {
        var r = e.onCaughtError
        r(n.value, {
          componentStack: n.stack,
          errorBoundary: t.tag === 1 ? t.stateNode : null
        })
      } catch (o) {
        setTimeout(function () {
          throw o
        })
      }
    }
    function Qp(e, t, n) {
      return (
        (n = $o(n)),
        (n.tag = 3),
        (n.payload = { element: null }),
        (n.callback = function () {
          ju(e, t)
        }),
        n
      )
    }
    function OS(e) {
      return ((e = $o(e)), (e.tag = 3), e)
    }
    function MS(e, t, n, r) {
      var o = n.type.getDerivedStateFromError
      if (typeof o == 'function') {
        var a = r.value
        ;((e.payload = function () {
          return o(a)
        }),
          (e.callback = function () {
            sv(t, n, r)
          }))
      }
      var i = n.stateNode
      i !== null &&
        typeof i.componentDidCatch == 'function' &&
        (e.callback = function () {
          ;(sv(t, n, r),
            typeof o != 'function' &&
              (qo === null ? (qo = new Set([this])) : qo.add(this)))
          var l = r.stack
          this.componentDidCatch(r.value, {
            componentStack: l !== null ? l : ''
          })
        })
    }
    function rM(e, t, n, r, o) {
      if (
        ((n.flags |= 32768),
        r !== null && typeof r == 'object' && typeof r.then == 'function')
      ) {
        if (
          ((t = n.alternate),
          t !== null && al(t, n, o, !0),
          (n = Sn.current),
          n !== null)
        ) {
          switch (n.tag) {
            case 31:
            case 13:
              return (
                jn === null
                  ? Fu()
                  : n.alternate === null && je === 0 && (je = 3),
                (n.flags &= -257),
                (n.flags |= 65536),
                (n.lanes = o),
                r === Lu
                  ? (n.flags |= 16384)
                  : ((t = n.updateQueue),
                    t === null ? (n.updateQueue = new Set([r])) : t.add(r),
                    dp(e, r, o)),
                !1
              )
            case 22:
              return (
                (n.flags |= 65536),
                r === Lu
                  ? (n.flags |= 16384)
                  : ((t = n.updateQueue),
                    t === null
                      ? ((t = {
                          transitions: null,
                          markerInstances: null,
                          retryQueue: new Set([r])
                        }),
                        (n.updateQueue = t))
                      : ((n = t.retryQueue),
                        n === null ? (t.retryQueue = new Set([r])) : n.add(r)),
                    dp(e, r, o)),
                !1
              )
          }
          throw Error(A(435, n.tag))
        }
        return (dp(e, r, o), Fu(), !1)
      }
      if (W)
        return (
          (t = Sn.current),
          t !== null
            ? ((t.flags & 65536) === 0 && (t.flags |= 256),
              (t.flags |= 65536),
              (t.lanes = o),
              r !== Vp && ((e = Error(A(422), { cause: r })), Ms(Un(e, n))))
            : (r !== Vp && ((t = Error(A(423), { cause: r })), Ms(Un(t, n))),
              (e = e.current.alternate),
              (e.flags |= 65536),
              (o &= -o),
              (e.lanes |= o),
              (r = Un(r, n)),
              (o = Qp(e.stateNode, r, o)),
              ep(e, o),
              je !== 4 && (je = 2)),
          !1
        )
      var a = Error(A(520), { cause: r })
      if (
        ((a = Un(a, n)),
        Ss === null ? (Ss = [a]) : Ss.push(a),
        je !== 4 && (je = 2),
        t === null)
      )
        return !0
      ;((r = Un(r, n)), (n = t))
      do {
        switch (n.tag) {
          case 3:
            return (
              (n.flags |= 65536),
              (e = o & -o),
              (n.lanes |= e),
              (e = Qp(n.stateNode, r, e)),
              ep(n, e),
              !1
            )
          case 1:
            if (
              ((t = n.type),
              (a = n.stateNode),
              (n.flags & 128) === 0 &&
                (typeof t.getDerivedStateFromError == 'function' ||
                  (a !== null &&
                    typeof a.componentDidCatch == 'function' &&
                    (qo === null || !qo.has(a)))))
            )
              return (
                (n.flags |= 65536),
                (o &= -o),
                (n.lanes |= o),
                (o = OS(o)),
                MS(o, e, n, r),
                ep(n, o),
                !1
              )
        }
        n = n.return
      } while (n !== null)
      return !1
    }
    var Qh = Error(A(461)),
      tt = !1
    function Tt(e, t, n, r) {
      t.child = e === null ? qb(t, null, n, r) : La(t, e.child, n, r)
    }
    function cv(e, t, n, r, o) {
      n = n.render
      var a = t.ref
      if ('ref' in r) {
        var i = {}
        for (var l in r) l !== 'ref' && (i[l] = r[l])
      } else i = r
      return (
        Da(t),
        (r = Uh(e, t, n, i, a, o)),
        (l = Bh()),
        e !== null && !tt
          ? (jh(e, t, o), to(e, t, o))
          : (W && l && _h(t), (t.flags |= 1), Tt(e, t, r, o), t.child)
      )
    }
    function uv(e, t, n, r, o) {
      if (e === null) {
        var a = n.type
        return typeof a == 'function' &&
          !Mh(a) &&
          a.defaultProps === void 0 &&
          n.compare === null
          ? ((t.tag = 15), (t.type = a), _S(e, t, a, r, o))
          : ((e = pu(n.type, null, r, t, t.mode, o)),
            (e.ref = t.ref),
            (e.return = t),
            (t.child = e))
      }
      if (((a = e.child), !Zh(e, o))) {
        var i = a.memoizedProps
        if (
          ((n = n.compare),
          (n = n !== null ? n : As),
          n(i, r) && e.ref === t.ref)
        )
          return to(e, t, o)
      }
      return (
        (t.flags |= 1),
        (e = Qr(a, r)),
        (e.ref = t.ref),
        (e.return = t),
        (t.child = e)
      )
    }
    function _S(e, t, n, r, o) {
      if (e !== null) {
        var a = e.memoizedProps
        if (As(a, r) && e.ref === t.ref)
          if (((tt = !1), (t.pendingProps = r = a), Zh(e, o)))
            (e.flags & 131072) !== 0 && (tt = !0)
          else return ((t.lanes = e.lanes), to(e, t, o))
      }
      return Zp(e, t, n, r, o)
    }
    function wS(e, t, n, r) {
      var o = r.children,
        a = e !== null ? e.memoizedState : null
      if (
        (e === null &&
          t.stateNode === null &&
          (t.stateNode = {
            _visibility: 1,
            _pendingMarkers: null,
            _retryCache: null,
            _transitions: null
          }),
        r.mode === 'hidden')
      ) {
        if ((t.flags & 128) !== 0) {
          if (((a = a !== null ? a.baseLanes | n : n), e !== null)) {
            for (r = t.child = e.child, o = 0; r !== null; )
              ((o = o | r.lanes | r.childLanes), (r = r.sibling))
            r = o & ~a
          } else ((r = 0), (t.child = null))
          return fv(e, t, a, n, r)
        }
        if ((n & 536870912) !== 0)
          ((t.memoizedState = { baseLanes: 0, cachePool: null }),
            e !== null && hu(t, a !== null ? a.cachePool : null),
            a !== null ? J1(t, a) : kp(),
            Xb(t))
        else
          return (
            (r = t.lanes = 536870912),
            fv(e, t, a !== null ? a.baseLanes | n : n, n, r)
          )
      } else
        a !== null
          ? (hu(t, a.cachePool), J1(t, a), No(t), (t.memoizedState = null))
          : (e !== null && hu(t, null), kp(), No(t))
      return (Tt(e, t, o, n), t.child)
    }
    function ss(e, t) {
      return (
        (e !== null && e.tag === 22) ||
          t.stateNode !== null ||
          (t.stateNode = {
            _visibility: 1,
            _pendingMarkers: null,
            _retryCache: null,
            _transitions: null
          }),
        t.sibling
      )
    }
    function fv(e, t, n, r, o) {
      var a = zh()
      return (
        (a = a === null ? null : { parent: et._currentValue, pool: a }),
        (t.memoizedState = { baseLanes: n, cachePool: a }),
        e !== null && hu(t, null),
        kp(),
        Xb(t),
        e !== null && al(e, t, r, !0),
        (t.childLanes = o),
        null
      )
    }
    function vu(e, t) {
      return (
        (t = $u({ mode: t.mode, children: t.children }, e.mode)),
        (t.ref = e.ref),
        (e.child = t),
        (t.return = e),
        t
      )
    }
    function mv(e, t, n) {
      return (
        La(t, e.child, null, n),
        (e = vu(t, t.pendingProps)),
        (e.flags |= 2),
        mn(t),
        (t.memoizedState = null),
        e
      )
    }
    function oM(e, t, n) {
      var r = t.pendingProps,
        o = (t.flags & 128) !== 0
      if (((t.flags &= -129), e === null)) {
        if (W) {
          if (r.mode === 'hidden')
            return ((e = vu(t, r)), (t.lanes = 536870912), ss(null, e))
          if (
            (Fp(t),
            (e = Ae)
              ? ((e = Ex(e, Bn)),
                (e = e !== null && e.data === '&' ? e : null),
                e !== null &&
                  ((t.memoizedState = {
                    dehydrated: e,
                    treeContext: Go !== null ? { id: br, overflow: Sr } : null,
                    retryLane: 536870912,
                    hydrationErrors: null
                  }),
                  (n = Hb(e)),
                  (n.return = t),
                  (t.child = n),
                  (Ot = t),
                  (Ae = null)))
              : (e = null),
            e === null)
          )
            throw Ko(t)
          return ((t.lanes = 536870912), null)
        }
        return vu(t, r)
      }
      var a = e.memoizedState
      if (a !== null) {
        var i = a.dehydrated
        if ((Fp(t), o))
          if (t.flags & 256) ((t.flags &= -257), (t = mv(e, t, n)))
          else if (t.memoizedState !== null)
            ((t.child = e.child), (t.flags |= 128), (t = null))
          else throw Error(A(558))
        else if (
          (tt || al(e, t, n, !1), (o = (n & e.childLanes) !== 0), tt || o)
        ) {
          if (
            ((r = ye),
            r !== null && ((i = lb(r, n)), i !== 0 && i !== a.retryLane))
          )
            throw ((a.retryLane = i), $a(e, i), It(r, e, i), Qh)
          ;(Fu(), (t = mv(e, t, n)))
        } else
          ((e = a.treeContext),
            (Ae = $n(i.nextSibling)),
            (Ot = t),
            (W = !0),
            (jo = null),
            (Bn = !1),
            e !== null && Ub(t, e),
            (t = vu(t, r)),
            (t.flags |= 4096))
        return t
      }
      return (
        (e = Qr(e.child, { mode: r.mode, children: r.children })),
        (e.ref = t.ref),
        (t.child = e),
        (e.return = t),
        e
      )
    }
    function bu(e, t) {
      var n = t.ref
      if (n === null) e !== null && e.ref !== null && (t.flags |= 4194816)
      else {
        if (typeof n != 'function' && typeof n != 'object') throw Error(A(284))
        ;(e === null || e.ref !== n) && (t.flags |= 4194816)
      }
    }
    function Zp(e, t, n, r, o) {
      return (
        Da(t),
        (n = Uh(e, t, n, r, void 0, o)),
        (r = Bh()),
        e !== null && !tt
          ? (jh(e, t, o), to(e, t, o))
          : (W && r && _h(t), (t.flags |= 1), Tt(e, t, n, o), t.child)
      )
    }
    function dv(e, t, n, r, o, a) {
      return (
        Da(t),
        (t.updateQueue = null),
        (n = Gb(t, r, n, o)),
        Yb(e),
        (r = Bh()),
        e !== null && !tt
          ? (jh(e, t, a), to(e, t, a))
          : (W && r && _h(t), (t.flags |= 1), Tt(e, t, n, a), t.child)
      )
    }
    function pv(e, t, n, r, o) {
      if ((Da(t), t.stateNode === null)) {
        var a = Hi,
          i = n.contextType
        ;(typeof i == 'object' && i !== null && (a = Mt(i)),
          (a = new n(r, a)),
          (t.memoizedState =
            a.state !== null && a.state !== void 0 ? a.state : null),
          (a.updater = Kp),
          (t.stateNode = a),
          (a._reactInternals = t),
          (a = t.stateNode),
          (a.props = r),
          (a.state = t.memoizedState),
          (a.refs = {}),
          Lh(t),
          (i = n.contextType),
          (a.context = typeof i == 'object' && i !== null ? Mt(i) : Hi),
          (a.state = t.memoizedState),
          (i = n.getDerivedStateFromProps),
          typeof i == 'function' &&
            (np(t, n, i, r), (a.state = t.memoizedState)),
          typeof n.getDerivedStateFromProps == 'function' ||
            typeof a.getSnapshotBeforeUpdate == 'function' ||
            (typeof a.UNSAFE_componentWillMount != 'function' &&
              typeof a.componentWillMount != 'function') ||
            ((i = a.state),
            typeof a.componentWillMount == 'function' && a.componentWillMount(),
            typeof a.UNSAFE_componentWillMount == 'function' &&
              a.UNSAFE_componentWillMount(),
            i !== a.state && Kp.enqueueReplaceState(a, a.state, null),
            gs(t, r, a, o),
            hs(),
            (a.state = t.memoizedState)),
          typeof a.componentDidMount == 'function' && (t.flags |= 4194308),
          (r = !0))
      } else if (e === null) {
        a = t.stateNode
        var l = t.memoizedProps,
          s = Va(n, l)
        a.props = s
        var c = a.context,
          u = n.contextType
        ;((i = Hi), typeof u == 'object' && u !== null && (i = Mt(u)))
        var m = n.getDerivedStateFromProps
        ;((u =
          typeof m == 'function' ||
          typeof a.getSnapshotBeforeUpdate == 'function'),
          (l = t.pendingProps !== l),
          u ||
            (typeof a.UNSAFE_componentWillReceiveProps != 'function' &&
              typeof a.componentWillReceiveProps != 'function') ||
            ((l || c !== i) && lv(t, a, r, i)),
          (Mo = !1))
        var f = t.memoizedState
        ;((a.state = f),
          gs(t, r, a, o),
          hs(),
          (c = t.memoizedState),
          l || f !== c || Mo
            ? (typeof m == 'function' &&
                (np(t, n, m, r), (c = t.memoizedState)),
              (s = Mo || iv(t, n, s, r, f, c, i))
                ? (u ||
                    (typeof a.UNSAFE_componentWillMount != 'function' &&
                      typeof a.componentWillMount != 'function') ||
                    (typeof a.componentWillMount == 'function' &&
                      a.componentWillMount(),
                    typeof a.UNSAFE_componentWillMount == 'function' &&
                      a.UNSAFE_componentWillMount()),
                  typeof a.componentDidMount == 'function' &&
                    (t.flags |= 4194308))
                : (typeof a.componentDidMount == 'function' &&
                    (t.flags |= 4194308),
                  (t.memoizedProps = r),
                  (t.memoizedState = c)),
              (a.props = r),
              (a.state = c),
              (a.context = i),
              (r = s))
            : (typeof a.componentDidMount == 'function' && (t.flags |= 4194308),
              (r = !1)))
      } else {
        ;((a = t.stateNode),
          Pp(e, t),
          (i = t.memoizedProps),
          (u = Va(n, i)),
          (a.props = u),
          (m = t.pendingProps),
          (f = a.context),
          (c = n.contextType),
          (s = Hi),
          typeof c == 'object' && c !== null && (s = Mt(c)),
          (l = n.getDerivedStateFromProps),
          (c =
            typeof l == 'function' ||
            typeof a.getSnapshotBeforeUpdate == 'function') ||
            (typeof a.UNSAFE_componentWillReceiveProps != 'function' &&
              typeof a.componentWillReceiveProps != 'function') ||
            ((i !== m || f !== s) && lv(t, a, r, s)),
          (Mo = !1),
          (f = t.memoizedState),
          (a.state = f),
          gs(t, r, a, o),
          hs())
        var d = t.memoizedState
        i !== m ||
        f !== d ||
        Mo ||
        (e !== null && e.dependencies !== null && Du(e.dependencies))
          ? (typeof l == 'function' && (np(t, n, l, r), (d = t.memoizedState)),
            (u =
              Mo ||
              iv(t, n, u, r, f, d, s) ||
              (e !== null && e.dependencies !== null && Du(e.dependencies)))
              ? (c ||
                  (typeof a.UNSAFE_componentWillUpdate != 'function' &&
                    typeof a.componentWillUpdate != 'function') ||
                  (typeof a.componentWillUpdate == 'function' &&
                    a.componentWillUpdate(r, d, s),
                  typeof a.UNSAFE_componentWillUpdate == 'function' &&
                    a.UNSAFE_componentWillUpdate(r, d, s)),
                typeof a.componentDidUpdate == 'function' && (t.flags |= 4),
                typeof a.getSnapshotBeforeUpdate == 'function' &&
                  (t.flags |= 1024))
              : (typeof a.componentDidUpdate != 'function' ||
                  (i === e.memoizedProps && f === e.memoizedState) ||
                  (t.flags |= 4),
                typeof a.getSnapshotBeforeUpdate != 'function' ||
                  (i === e.memoizedProps && f === e.memoizedState) ||
                  (t.flags |= 1024),
                (t.memoizedProps = r),
                (t.memoizedState = d)),
            (a.props = r),
            (a.state = d),
            (a.context = s),
            (r = u))
          : (typeof a.componentDidUpdate != 'function' ||
              (i === e.memoizedProps && f === e.memoizedState) ||
              (t.flags |= 4),
            typeof a.getSnapshotBeforeUpdate != 'function' ||
              (i === e.memoizedProps && f === e.memoizedState) ||
              (t.flags |= 1024),
            (r = !1))
      }
      return (
        (a = r),
        bu(e, t),
        (r = (t.flags & 128) !== 0),
        a || r
          ? ((a = t.stateNode),
            (n =
              r && typeof n.getDerivedStateFromError != 'function'
                ? null
                : a.render()),
            (t.flags |= 1),
            e !== null && r
              ? ((t.child = La(t, e.child, null, o)),
                (t.child = La(t, null, n, o)))
              : Tt(e, t, n, o),
            (t.memoizedState = a.state),
            (e = t.child))
          : (e = to(e, t, o)),
        e
      )
    }
    function hv(e, t, n, r) {
      return (za(), (t.flags |= 256), Tt(e, t, n, r), t.child)
    }
    var rp = {
      dehydrated: null,
      treeContext: null,
      retryLane: 0,
      hydrationErrors: null
    }
    function op(e) {
      return { baseLanes: e, cachePool: jb() }
    }
    function ap(e, t, n) {
      return ((e = e !== null ? e.childLanes & ~n : 0), t && (e |= pn), e)
    }
    function NS(e, t, n) {
      var r = t.pendingProps,
        o = !1,
        a = (t.flags & 128) !== 0,
        i
      if (
        ((i = a) ||
          (i =
            e !== null && e.memoizedState === null
              ? !1
              : (Xe.current & 2) !== 0),
        i && ((o = !0), (t.flags &= -129)),
        (i = (t.flags & 32) !== 0),
        (t.flags &= -33),
        e === null)
      ) {
        if (W) {
          if (
            (o ? wo(t) : No(t),
            (e = Ae)
              ? ((e = Ex(e, Bn)),
                (e = e !== null && e.data !== '&' ? e : null),
                e !== null &&
                  ((t.memoizedState = {
                    dehydrated: e,
                    treeContext: Go !== null ? { id: br, overflow: Sr } : null,
                    retryLane: 536870912,
                    hydrationErrors: null
                  }),
                  (n = Hb(e)),
                  (n.return = t),
                  (t.child = n),
                  (Ot = t),
                  (Ae = null)))
              : (e = null),
            e === null)
          )
            throw Ko(t)
          return (uh(e) ? (t.lanes = 32) : (t.lanes = 536870912), null)
        }
        var l = r.children
        return (
          (r = r.fallback),
          o
            ? (No(t),
              (o = t.mode),
              (l = $u({ mode: 'hidden', children: l }, o)),
              (r = Ma(r, o, n, null)),
              (l.return = t),
              (r.return = t),
              (l.sibling = r),
              (t.child = l),
              (r = t.child),
              (r.memoizedState = op(n)),
              (r.childLanes = ap(e, i, n)),
              (t.memoizedState = rp),
              ss(null, r))
            : (wo(t), Wp(t, l))
        )
      }
      var s = e.memoizedState
      if (s !== null && ((l = s.dehydrated), l !== null)) {
        if (a)
          t.flags & 256
            ? (wo(t), (t.flags &= -257), (t = ip(e, t, n)))
            : t.memoizedState !== null
              ? (No(t), (t.child = e.child), (t.flags |= 128), (t = null))
              : (No(t),
                (l = r.fallback),
                (o = t.mode),
                (r = $u({ mode: 'visible', children: r.children }, o)),
                (l = Ma(l, o, n, null)),
                (l.flags |= 2),
                (r.return = t),
                (l.return = t),
                (r.sibling = l),
                (t.child = r),
                La(t, e.child, null, n),
                (r = t.child),
                (r.memoizedState = op(n)),
                (r.childLanes = ap(e, i, n)),
                (t.memoizedState = rp),
                (t = ss(null, r)))
        else if ((wo(t), uh(l))) {
          if (((i = l.nextSibling && l.nextSibling.dataset), i)) var c = i.dgst
          ;((i = c),
            (r = Error(A(419))),
            (r.stack = ''),
            (r.digest = i),
            Ms({ value: r, source: null, stack: null }),
            (t = ip(e, t, n)))
        } else if (
          (tt || al(e, t, n, !1), (i = (n & e.childLanes) !== 0), tt || i)
        ) {
          if (
            ((i = ye),
            i !== null && ((r = lb(i, n)), r !== 0 && r !== s.retryLane))
          )
            throw ((s.retryLane = r), $a(e, r), It(i, e, r), Qh)
          ;(ch(l) || Fu(), (t = ip(e, t, n)))
        } else
          ch(l)
            ? ((t.flags |= 192), (t.child = e.child), (t = null))
            : ((e = s.treeContext),
              (Ae = $n(l.nextSibling)),
              (Ot = t),
              (W = !0),
              (jo = null),
              (Bn = !1),
              e !== null && Ub(t, e),
              (t = Wp(t, r.children)),
              (t.flags |= 4096))
        return t
      }
      return o
        ? (No(t),
          (l = r.fallback),
          (o = t.mode),
          (s = e.child),
          (c = s.sibling),
          (r = Qr(s, { mode: 'hidden', children: r.children })),
          (r.subtreeFlags = s.subtreeFlags & 65011712),
          c !== null
            ? (l = Qr(c, l))
            : ((l = Ma(l, o, n, null)), (l.flags |= 2)),
          (l.return = t),
          (r.return = t),
          (r.sibling = l),
          (t.child = r),
          ss(null, r),
          (r = t.child),
          (l = e.child.memoizedState),
          l === null
            ? (l = op(n))
            : ((o = l.cachePool),
              o !== null
                ? ((s = et._currentValue),
                  (o = o.parent !== s ? { parent: s, pool: s } : o))
                : (o = jb()),
              (l = { baseLanes: l.baseLanes | n, cachePool: o })),
          (r.memoizedState = l),
          (r.childLanes = ap(e, i, n)),
          (t.memoizedState = rp),
          ss(e.child, r))
        : (wo(t),
          (n = e.child),
          (e = n.sibling),
          (n = Qr(n, { mode: 'visible', children: r.children })),
          (n.return = t),
          (n.sibling = null),
          e !== null &&
            ((i = t.deletions),
            i === null ? ((t.deletions = [e]), (t.flags |= 16)) : i.push(e)),
          (t.child = n),
          (t.memoizedState = null),
          n)
    }
    function Wp(e, t) {
      return (
        (t = $u({ mode: 'visible', children: t }, e.mode)),
        (t.return = e),
        (e.child = t)
      )
    }
    function $u(e, t) {
      return ((e = dn(22, e, null, t)), (e.lanes = 0), e)
    }
    function ip(e, t, n) {
      return (
        La(t, e.child, null, n),
        (e = Wp(t, t.pendingProps.children)),
        (e.flags |= 2),
        (t.memoizedState = null),
        e
      )
    }
    function gv(e, t, n) {
      e.lanes |= t
      var r = e.alternate
      ;(r !== null && (r.lanes |= t), Bp(e.return, t, n))
    }
    function lp(e, t, n, r, o, a) {
      var i = e.memoizedState
      i === null
        ? (e.memoizedState = {
            isBackwards: t,
            rendering: null,
            renderingStartTime: 0,
            last: r,
            tail: n,
            tailMode: o,
            treeForkCount: a
          })
        : ((i.isBackwards = t),
          (i.rendering = null),
          (i.renderingStartTime = 0),
          (i.last = r),
          (i.tail = n),
          (i.tailMode = o),
          (i.treeForkCount = a))
    }
    function zS(e, t, n) {
      var r = t.pendingProps,
        o = r.revealOrder,
        a = r.tail
      r = r.children
      var i = Xe.current,
        l = (i & 2) !== 0
      if (
        (l ? ((i = (i & 1) | 2), (t.flags |= 128)) : (i &= 1),
        be(Xe, i),
        Tt(e, t, r, n),
        (r = W ? Os : 0),
        !l && e !== null && (e.flags & 128) !== 0)
      )
        e: for (e = t.child; e !== null; ) {
          if (e.tag === 13) e.memoizedState !== null && gv(e, n, t)
          else if (e.tag === 19) gv(e, n, t)
          else if (e.child !== null) {
            ;((e.child.return = e), (e = e.child))
            continue
          }
          if (e === t) break e
          for (; e.sibling === null; ) {
            if (e.return === null || e.return === t) break e
            e = e.return
          }
          ;((e.sibling.return = e.return), (e = e.sibling))
        }
      switch (o) {
        case 'forwards':
          for (n = t.child, o = null; n !== null; )
            ((e = n.alternate),
              e !== null && Vu(e) === null && (o = n),
              (n = n.sibling))
          ;((n = o),
            n === null
              ? ((o = t.child), (t.child = null))
              : ((o = n.sibling), (n.sibling = null)),
            lp(t, !1, o, n, a, r))
          break
        case 'backwards':
        case 'unstable_legacy-backwards':
          for (n = null, o = t.child, t.child = null; o !== null; ) {
            if (((e = o.alternate), e !== null && Vu(e) === null)) {
              t.child = o
              break
            }
            ;((e = o.sibling), (o.sibling = n), (n = o), (o = e))
          }
          lp(t, !0, n, null, a, r)
          break
        case 'together':
          lp(t, !1, null, null, void 0, r)
          break
        default:
          t.memoizedState = null
      }
      return t.child
    }
    function to(e, t, n) {
      if (
        (e !== null && (t.dependencies = e.dependencies),
        (Zo |= t.lanes),
        (n & t.childLanes) === 0)
      )
        if (e !== null) {
          if ((al(e, t, n, !1), (n & t.childLanes) === 0)) return null
        } else return null
      if (e !== null && t.child !== e.child) throw Error(A(153))
      if (t.child !== null) {
        for (
          e = t.child, n = Qr(e, e.pendingProps), t.child = n, n.return = t;
          e.sibling !== null;
        )
          ((e = e.sibling),
            (n = n.sibling = Qr(e, e.pendingProps)),
            (n.return = t))
        n.sibling = null
      }
      return t.child
    }
    function Zh(e, t) {
      return (e.lanes & t) !== 0
        ? !0
        : ((e = e.dependencies), !!(e !== null && Du(e)))
    }
    function aM(e, t, n) {
      switch (t.tag) {
        case 3:
          ;(Au(t, t.stateNode.containerInfo),
            _o(t, et, e.memoizedState.cache),
            za())
          break
        case 27:
        case 5:
          Tp(t)
          break
        case 4:
          Au(t, t.stateNode.containerInfo)
          break
        case 10:
          _o(t, t.type, t.memoizedProps.value)
          break
        case 31:
          if (t.memoizedState !== null) return ((t.flags |= 128), Fp(t), null)
          break
        case 13:
          var r = t.memoizedState
          if (r !== null)
            return r.dehydrated !== null
              ? (wo(t), (t.flags |= 128), null)
              : (n & t.child.childLanes) !== 0
                ? NS(e, t, n)
                : (wo(t), (e = to(e, t, n)), e !== null ? e.sibling : null)
          wo(t)
          break
        case 19:
          var o = (e.flags & 128) !== 0
          if (
            ((r = (n & t.childLanes) !== 0),
            r || (al(e, t, n, !1), (r = (n & t.childLanes) !== 0)),
            o)
          ) {
            if (r) return zS(e, t, n)
            t.flags |= 128
          }
          if (
            ((o = t.memoizedState),
            o !== null &&
              ((o.rendering = null), (o.tail = null), (o.lastEffect = null)),
            be(Xe, Xe.current),
            r)
          )
            break
          return null
        case 22:
          return ((t.lanes = 0), wS(e, t, n, t.pendingProps))
        case 24:
          _o(t, et, e.memoizedState.cache)
      }
      return to(e, t, n)
    }
    function DS(e, t, n) {
      if (e !== null)
        if (e.memoizedProps !== t.pendingProps) tt = !0
        else {
          if (!Zh(e, n) && (t.flags & 128) === 0)
            return ((tt = !1), aM(e, t, n))
          tt = (e.flags & 131072) !== 0
        }
      else ((tt = !1), W && (t.flags & 1048576) !== 0 && Vb(t, Os, t.index))
      switch (((t.lanes = 0), t.tag)) {
        case 16:
          e: {
            var r = t.pendingProps
            if (((e = Ta(t.elementType)), (t.type = e), typeof e == 'function'))
              Mh(e)
                ? ((r = Va(e, r)), (t.tag = 1), (t = pv(null, t, e, r, n)))
                : ((t.tag = 0), (t = Zp(null, t, e, r, n)))
            else {
              if (e != null) {
                var o = e.$$typeof
                if (o === ph) {
                  ;((t.tag = 11), (t = cv(null, t, e, r, n)))
                  break e
                } else if (o === hh) {
                  ;((t.tag = 14), (t = uv(null, t, e, r, n)))
                  break e
                }
              }
              throw ((t = Cp(e) || e), Error(A(306, t, '')))
            }
          }
          return t
        case 0:
          return Zp(e, t, t.type, t.pendingProps, n)
        case 1:
          return ((r = t.type), (o = Va(r, t.pendingProps)), pv(e, t, r, o, n))
        case 3:
          e: {
            if ((Au(t, t.stateNode.containerInfo), e === null))
              throw Error(A(387))
            r = t.pendingProps
            var a = t.memoizedState
            ;((o = a.element), Pp(e, t), gs(t, r, null, n))
            var i = t.memoizedState
            if (
              ((r = i.cache),
              _o(t, et, r),
              r !== a.cache && jp(t, [et], n, !0),
              hs(),
              (r = i.element),
              a.isDehydrated)
            )
              if (
                ((a = { element: r, isDehydrated: !1, cache: i.cache }),
                (t.updateQueue.baseState = a),
                (t.memoizedState = a),
                t.flags & 256)
              ) {
                t = hv(e, t, r, n)
                break e
              } else if (r !== o) {
                ;((o = Un(Error(A(424)), t)), Ms(o), (t = hv(e, t, r, n)))
                break e
              } else
                for (
                  e = t.stateNode.containerInfo,
                    e.nodeType === 9
                      ? (e = e.body)
                      : (e = e.nodeName === 'HTML' ? e.ownerDocument.body : e),
                    Ae = $n(e.firstChild),
                    Ot = t,
                    W = !0,
                    jo = null,
                    Bn = !0,
                    n = qb(t, null, r, n),
                    t.child = n;
                  n;
                )
                  ((n.flags = (n.flags & -3) | 4096), (n = n.sibling))
            else {
              if ((za(), r === o)) {
                t = to(e, t, n)
                break e
              }
              Tt(e, t, r, n)
            }
            t = t.child
          }
          return t
        case 26:
          return (
            bu(e, t),
            e === null
              ? (n = Bv(t.type, null, t.pendingProps, null))
                ? (t.memoizedState = n)
                : W ||
                  ((n = t.type),
                  (e = t.pendingProps),
                  (r = Ku(Bo.current).createElement(n)),
                  (r[At] = t),
                  (r[Jt] = e),
                  _t(r, n, e),
                  gt(r),
                  (t.stateNode = r))
              : (t.memoizedState = Bv(
                  t.type,
                  e.memoizedProps,
                  t.pendingProps,
                  e.memoizedState
                )),
            null
          )
        case 27:
          return (
            Tp(t),
            e === null &&
              W &&
              ((r = t.stateNode = Cx(t.type, t.pendingProps, Bo.current)),
              (Ot = t),
              (Bn = !0),
              (o = Ae),
              Io(t.type) ? ((fh = o), (Ae = $n(r.firstChild))) : (Ae = o)),
            Tt(e, t, t.pendingProps.children, n),
            bu(e, t),
            e === null && (t.flags |= 4194304),
            t.child
          )
        case 5:
          return (
            e === null &&
              W &&
              ((o = r = Ae) &&
                ((r = DM(r, t.type, t.pendingProps, Bn)),
                r !== null
                  ? ((t.stateNode = r),
                    (Ot = t),
                    (Ae = $n(r.firstChild)),
                    (Bn = !1),
                    (o = !0))
                  : (o = !1)),
              o || Ko(t)),
            Tp(t),
            (o = t.type),
            (a = t.pendingProps),
            (i = e !== null ? e.memoizedProps : null),
            (r = a.children),
            lh(o, a) ? (r = null) : i !== null && lh(o, i) && (t.flags |= 32),
            t.memoizedState !== null &&
              ((o = Uh(e, t, ZO, null, null, n)), (Ls._currentValue = o)),
            bu(e, t),
            Tt(e, t, r, n),
            t.child
          )
        case 6:
          return (
            e === null &&
              W &&
              ((e = n = Ae) &&
                ((n = LM(n, t.pendingProps, Bn)),
                n !== null
                  ? ((t.stateNode = n), (Ot = t), (Ae = null), (e = !0))
                  : (e = !1)),
              e || Ko(t)),
            null
          )
        case 13:
          return NS(e, t, n)
        case 4:
          return (
            Au(t, t.stateNode.containerInfo),
            (r = t.pendingProps),
            e === null ? (t.child = La(t, null, r, n)) : Tt(e, t, r, n),
            t.child
          )
        case 11:
          return cv(e, t, t.type, t.pendingProps, n)
        case 7:
          return (Tt(e, t, t.pendingProps, n), t.child)
        case 8:
          return (Tt(e, t, t.pendingProps.children, n), t.child)
        case 12:
          return (Tt(e, t, t.pendingProps.children, n), t.child)
        case 10:
          return (
            (r = t.pendingProps),
            _o(t, t.type, r.value),
            Tt(e, t, r.children, n),
            t.child
          )
        case 9:
          return (
            (o = t.type._context),
            (r = t.pendingProps.children),
            Da(t),
            (o = Mt(o)),
            (r = r(o)),
            (t.flags |= 1),
            Tt(e, t, r, n),
            t.child
          )
        case 14:
          return uv(e, t, t.type, t.pendingProps, n)
        case 15:
          return _S(e, t, t.type, t.pendingProps, n)
        case 19:
          return zS(e, t, n)
        case 31:
          return oM(e, t, n)
        case 22:
          return wS(e, t, n, t.pendingProps)
        case 24:
          return (
            Da(t),
            (r = Mt(et)),
            e === null
              ? ((o = zh()),
                o === null &&
                  ((o = ye),
                  (a = Nh()),
                  (o.pooledCache = a),
                  a.refCount++,
                  a !== null && (o.pooledCacheLanes |= n),
                  (o = a)),
                (t.memoizedState = { parent: r, cache: o }),
                Lh(t),
                _o(t, et, o))
              : ((e.lanes & n) !== 0 && (Pp(e, t), gs(t, null, null, n), hs()),
                (o = e.memoizedState),
                (a = t.memoizedState),
                o.parent !== r
                  ? ((o = { parent: r, cache: r }),
                    (t.memoizedState = o),
                    t.lanes === 0 &&
                      (t.memoizedState = t.updateQueue.baseState = o),
                    _o(t, et, r))
                  : ((r = a.cache),
                    _o(t, et, r),
                    r !== o.cache && jp(t, [et], n, !0))),
            Tt(e, t, t.pendingProps.children, n),
            t.child
          )
        case 29:
          throw t.pendingProps
      }
      throw Error(A(156, t.tag))
    }
    function $r(e) {
      e.flags |= 4
    }
    function sp(e, t, n, r, o) {
      if (((t = (e.mode & 32) !== 0) && (t = !1), t)) {
        if (((e.flags |= 16777216), (o & 335544128) === o))
          if (e.stateNode.complete) e.flags |= 8192
          else if (rx()) e.flags |= 8192
          else throw ((wa = Lu), Dh)
      } else e.flags &= -16777217
    }
    function yv(e, t) {
      if (t.type !== 'stylesheet' || (t.state.loading & 4) !== 0)
        e.flags &= -16777217
      else if (((e.flags |= 16777216), !Ax(t)))
        if (rx()) e.flags |= 8192
        else throw ((wa = Lu), Dh)
    }
    function ru(e, t) {
      ;(t !== null && (e.flags |= 4),
        e.flags & 16384 &&
          ((t = e.tag !== 22 ? ob() : 536870912), (e.lanes |= t), (Ii |= t)))
    }
    function ts(e, t) {
      if (!W)
        switch (e.tailMode) {
          case 'hidden':
            t = e.tail
            for (var n = null; t !== null; )
              (t.alternate !== null && (n = t), (t = t.sibling))
            n === null ? (e.tail = null) : (n.sibling = null)
            break
          case 'collapsed':
            n = e.tail
            for (var r = null; n !== null; )
              (n.alternate !== null && (r = n), (n = n.sibling))
            r === null
              ? t || e.tail === null
                ? (e.tail = null)
                : (e.tail.sibling = null)
              : (r.sibling = null)
        }
    }
    function Te(e) {
      var t = e.alternate !== null && e.alternate.child === e.child,
        n = 0,
        r = 0
      if (t)
        for (var o = e.child; o !== null; )
          ((n |= o.lanes | o.childLanes),
            (r |= o.subtreeFlags & 65011712),
            (r |= o.flags & 65011712),
            (o.return = e),
            (o = o.sibling))
      else
        for (o = e.child; o !== null; )
          ((n |= o.lanes | o.childLanes),
            (r |= o.subtreeFlags),
            (r |= o.flags),
            (o.return = e),
            (o = o.sibling))
      return ((e.subtreeFlags |= r), (e.childLanes = n), t)
    }
    function iM(e, t, n) {
      var r = t.pendingProps
      switch ((wh(t), t.tag)) {
        case 16:
        case 15:
        case 0:
        case 11:
        case 7:
        case 8:
        case 12:
        case 9:
        case 14:
          return (Te(t), null)
        case 1:
          return (Te(t), null)
        case 3:
          return (
            (n = t.stateNode),
            (r = null),
            e !== null && (r = e.memoizedState.cache),
            t.memoizedState.cache !== r && (t.flags |= 2048),
            Zr(et),
            Yi(),
            n.pendingContext &&
              ((n.context = n.pendingContext), (n.pendingContext = null)),
            (e === null || e.child === null) &&
              (Ci(t)
                ? $r(t)
                : e === null ||
                  (e.memoizedState.isDehydrated && (t.flags & 256) === 0) ||
                  ((t.flags |= 1024), Jd())),
            Te(t),
            null
          )
        case 26:
          var o = t.type,
            a = t.memoizedState
          return (
            e === null
              ? ($r(t),
                a !== null ? (Te(t), yv(t, a)) : (Te(t), sp(t, o, null, r, n)))
              : a
                ? a !== e.memoizedState
                  ? ($r(t), Te(t), yv(t, a))
                  : (Te(t), (t.flags &= -16777217))
                : ((e = e.memoizedProps),
                  e !== r && $r(t),
                  Te(t),
                  sp(t, o, e, r, n)),
            null
          )
        case 27:
          if (
            (Ou(t),
            (n = Bo.current),
            (o = t.type),
            e !== null && t.stateNode != null)
          )
            e.memoizedProps !== r && $r(t)
          else {
            if (!r) {
              if (t.stateNode === null) throw Error(A(166))
              return (Te(t), null)
            }
            ;((e = Er.current),
              Ci(t) ? Y1(t, e) : ((e = Cx(o, r, n)), (t.stateNode = e), $r(t)))
          }
          return (Te(t), null)
        case 5:
          if ((Ou(t), (o = t.type), e !== null && t.stateNode != null))
            e.memoizedProps !== r && $r(t)
          else {
            if (!r) {
              if (t.stateNode === null) throw Error(A(166))
              return (Te(t), null)
            }
            if (((a = Er.current), Ci(t))) Y1(t, a)
            else {
              var i = Ku(Bo.current)
              switch (a) {
                case 1:
                  a = i.createElementNS('http://www.w3.org/2000/svg', o)
                  break
                case 2:
                  a = i.createElementNS('http://www.w3.org/1998/Math/MathML', o)
                  break
                default:
                  switch (o) {
                    case 'svg':
                      a = i.createElementNS('http://www.w3.org/2000/svg', o)
                      break
                    case 'math':
                      a = i.createElementNS(
                        'http://www.w3.org/1998/Math/MathML',
                        o
                      )
                      break
                    case 'script':
                      ;((a = i.createElement('div')),
                        (a.innerHTML = '<script><\/script>'),
                        (a = a.removeChild(a.firstChild)))
                      break
                    case 'select':
                      ;((a =
                        typeof r.is == 'string'
                          ? i.createElement('select', { is: r.is })
                          : i.createElement('select')),
                        r.multiple
                          ? (a.multiple = !0)
                          : r.size && (a.size = r.size))
                      break
                    default:
                      a =
                        typeof r.is == 'string'
                          ? i.createElement(o, { is: r.is })
                          : i.createElement(o)
                  }
              }
              ;((a[At] = t), (a[Jt] = r))
              e: for (i = t.child; i !== null; ) {
                if (i.tag === 5 || i.tag === 6) a.appendChild(i.stateNode)
                else if (i.tag !== 4 && i.tag !== 27 && i.child !== null) {
                  ;((i.child.return = i), (i = i.child))
                  continue
                }
                if (i === t) break e
                for (; i.sibling === null; ) {
                  if (i.return === null || i.return === t) break e
                  i = i.return
                }
                ;((i.sibling.return = i.return), (i = i.sibling))
              }
              t.stateNode = a
              e: switch ((_t(a, o, r), o)) {
                case 'button':
                case 'input':
                case 'select':
                case 'textarea':
                  r = !!r.autoFocus
                  break e
                case 'img':
                  r = !0
                  break e
                default:
                  r = !1
              }
              r && $r(t)
            }
          }
          return (
            Te(t),
            sp(
              t,
              t.type,
              e === null ? null : e.memoizedProps,
              t.pendingProps,
              n
            ),
            null
          )
        case 6:
          if (e && t.stateNode != null) e.memoizedProps !== r && $r(t)
          else {
            if (typeof r != 'string' && t.stateNode === null)
              throw Error(A(166))
            if (((e = Bo.current), Ci(t))) {
              if (
                ((e = t.stateNode),
                (n = t.memoizedProps),
                (r = null),
                (o = Ot),
                o !== null)
              )
                switch (o.tag) {
                  case 27:
                  case 5:
                    r = o.memoizedProps
                }
              ;((e[At] = t),
                (e = !!(
                  e.nodeValue === n ||
                  (r !== null && r.suppressHydrationWarning === !0) ||
                  bx(e.nodeValue, n)
                )),
                e || Ko(t, !0))
            } else
              ((e = Ku(e).createTextNode(r)), (e[At] = t), (t.stateNode = e))
          }
          return (Te(t), null)
        case 31:
          if (((n = t.memoizedState), e === null || e.memoizedState !== null)) {
            if (((r = Ci(t)), n !== null)) {
              if (e === null) {
                if (!r) throw Error(A(318))
                if (
                  ((e = t.memoizedState),
                  (e = e !== null ? e.dehydrated : null),
                  !e)
                )
                  throw Error(A(557))
                e[At] = t
              } else
                (za(),
                  (t.flags & 128) === 0 && (t.memoizedState = null),
                  (t.flags |= 4))
              ;(Te(t), (e = !1))
            } else
              ((n = Jd()),
                e !== null &&
                  e.memoizedState !== null &&
                  (e.memoizedState.hydrationErrors = n),
                (e = !0))
            if (!e) return t.flags & 256 ? (mn(t), t) : (mn(t), null)
            if ((t.flags & 128) !== 0) throw Error(A(558))
          }
          return (Te(t), null)
        case 13:
          if (
            ((r = t.memoizedState),
            e === null ||
              (e.memoizedState !== null && e.memoizedState.dehydrated !== null))
          ) {
            if (((o = Ci(t)), r !== null && r.dehydrated !== null)) {
              if (e === null) {
                if (!o) throw Error(A(318))
                if (
                  ((o = t.memoizedState),
                  (o = o !== null ? o.dehydrated : null),
                  !o)
                )
                  throw Error(A(317))
                o[At] = t
              } else
                (za(),
                  (t.flags & 128) === 0 && (t.memoizedState = null),
                  (t.flags |= 4))
              ;(Te(t), (o = !1))
            } else
              ((o = Jd()),
                e !== null &&
                  e.memoizedState !== null &&
                  (e.memoizedState.hydrationErrors = o),
                (o = !0))
            if (!o) return t.flags & 256 ? (mn(t), t) : (mn(t), null)
          }
          return (
            mn(t),
            (t.flags & 128) !== 0
              ? ((t.lanes = n), t)
              : ((n = r !== null),
                (e = e !== null && e.memoizedState !== null),
                n &&
                  ((r = t.child),
                  (o = null),
                  r.alternate !== null &&
                    r.alternate.memoizedState !== null &&
                    r.alternate.memoizedState.cachePool !== null &&
                    (o = r.alternate.memoizedState.cachePool.pool),
                  (a = null),
                  r.memoizedState !== null &&
                    r.memoizedState.cachePool !== null &&
                    (a = r.memoizedState.cachePool.pool),
                  a !== o && (r.flags |= 2048)),
                n !== e && n && (t.child.flags |= 8192),
                ru(t, t.updateQueue),
                Te(t),
                null)
          )
        case 4:
          return (
            Yi(),
            e === null && rg(t.stateNode.containerInfo),
            Te(t),
            null
          )
        case 10:
          return (Zr(t.type), Te(t), null)
        case 19:
          if ((yt(Xe), (r = t.memoizedState), r === null)) return (Te(t), null)
          if (((o = (t.flags & 128) !== 0), (a = r.rendering), a === null))
            if (o) ts(r, !1)
            else {
              if (je !== 0 || (e !== null && (e.flags & 128) !== 0))
                for (e = t.child; e !== null; ) {
                  if (((a = Vu(e)), a !== null)) {
                    for (
                      t.flags |= 128,
                        ts(r, !1),
                        e = a.updateQueue,
                        t.updateQueue = e,
                        ru(t, e),
                        t.subtreeFlags = 0,
                        e = n,
                        n = t.child;
                      n !== null;
                    )
                      (Lb(n, e), (n = n.sibling))
                    return (
                      be(Xe, (Xe.current & 1) | 2),
                      W && Fr(t, r.treeForkCount),
                      t.child
                    )
                  }
                  e = e.sibling
                }
              r.tail !== null &&
                hn() > qu &&
                ((t.flags |= 128), (o = !0), ts(r, !1), (t.lanes = 4194304))
            }
          else {
            if (!o)
              if (((e = Vu(a)), e !== null)) {
                if (
                  ((t.flags |= 128),
                  (o = !0),
                  (e = e.updateQueue),
                  (t.updateQueue = e),
                  ru(t, e),
                  ts(r, !0),
                  r.tail === null &&
                    r.tailMode === 'hidden' &&
                    !a.alternate &&
                    !W)
                )
                  return (Te(t), null)
              } else
                2 * hn() - r.renderingStartTime > qu &&
                  n !== 536870912 &&
                  ((t.flags |= 128), (o = !0), ts(r, !1), (t.lanes = 4194304))
            r.isBackwards
              ? ((a.sibling = t.child), (t.child = a))
              : ((e = r.last),
                e !== null ? (e.sibling = a) : (t.child = a),
                (r.last = a))
          }
          return r.tail !== null
            ? ((e = r.tail),
              (r.rendering = e),
              (r.tail = e.sibling),
              (r.renderingStartTime = hn()),
              (e.sibling = null),
              (n = Xe.current),
              be(Xe, o ? (n & 1) | 2 : n & 1),
              W && Fr(t, r.treeForkCount),
              e)
            : (Te(t), null)
        case 22:
        case 23:
          return (
            mn(t),
            Hh(),
            (r = t.memoizedState !== null),
            e !== null
              ? (e.memoizedState !== null) !== r && (t.flags |= 8192)
              : r && (t.flags |= 8192),
            r
              ? (n & 536870912) !== 0 &&
                (t.flags & 128) === 0 &&
                (Te(t), t.subtreeFlags & 6 && (t.flags |= 8192))
              : Te(t),
            (n = t.updateQueue),
            n !== null && ru(t, n.retryQueue),
            (n = null),
            e !== null &&
              e.memoizedState !== null &&
              e.memoizedState.cachePool !== null &&
              (n = e.memoizedState.cachePool.pool),
            (r = null),
            t.memoizedState !== null &&
              t.memoizedState.cachePool !== null &&
              (r = t.memoizedState.cachePool.pool),
            r !== n && (t.flags |= 2048),
            e !== null && yt(_a),
            null
          )
        case 24:
          return (
            (n = null),
            e !== null && (n = e.memoizedState.cache),
            t.memoizedState.cache !== n && (t.flags |= 2048),
            Zr(et),
            Te(t),
            null
          )
        case 25:
          return null
        case 30:
          return null
      }
      throw Error(A(156, t.tag))
    }
    function lM(e, t) {
      switch ((wh(t), t.tag)) {
        case 1:
          return (
            (e = t.flags),
            e & 65536 ? ((t.flags = (e & -65537) | 128), t) : null
          )
        case 3:
          return (
            Zr(et),
            Yi(),
            (e = t.flags),
            (e & 65536) !== 0 && (e & 128) === 0
              ? ((t.flags = (e & -65537) | 128), t)
              : null
          )
        case 26:
        case 27:
        case 5:
          return (Ou(t), null)
        case 31:
          if (t.memoizedState !== null) {
            if ((mn(t), t.alternate === null)) throw Error(A(340))
            za()
          }
          return (
            (e = t.flags),
            e & 65536 ? ((t.flags = (e & -65537) | 128), t) : null
          )
        case 13:
          if (
            (mn(t), (e = t.memoizedState), e !== null && e.dehydrated !== null)
          ) {
            if (t.alternate === null) throw Error(A(340))
            za()
          }
          return (
            (e = t.flags),
            e & 65536 ? ((t.flags = (e & -65537) | 128), t) : null
          )
        case 19:
          return (yt(Xe), null)
        case 4:
          return (Yi(), null)
        case 10:
          return (Zr(t.type), null)
        case 22:
        case 23:
          return (
            mn(t),
            Hh(),
            e !== null && yt(_a),
            (e = t.flags),
            e & 65536 ? ((t.flags = (e & -65537) | 128), t) : null
          )
        case 24:
          return (Zr(et), null)
        case 25:
          return null
        default:
          return null
      }
    }
    function LS(e, t) {
      switch ((wh(t), t.tag)) {
        case 3:
          ;(Zr(et), Yi())
          break
        case 26:
        case 27:
        case 5:
          Ou(t)
          break
        case 4:
          Yi()
          break
        case 31:
          t.memoizedState !== null && mn(t)
          break
        case 13:
          mn(t)
          break
        case 19:
          yt(Xe)
          break
        case 10:
          Zr(t.type)
          break
        case 22:
        case 23:
          ;(mn(t), Hh(), e !== null && yt(_a))
          break
        case 24:
          Zr(et)
      }
    }
    function Xs(e, t) {
      try {
        var n = t.updateQueue,
          r = n !== null ? n.lastEffect : null
        if (r !== null) {
          var o = r.next
          n = o
          do {
            if ((n.tag & e) === e) {
              r = void 0
              var a = n.create,
                i = n.inst
              ;((r = a()), (i.destroy = r))
            }
            n = n.next
          } while (n !== o)
        }
      } catch (l) {
        se(t, t.return, l)
      }
    }
    function Qo(e, t, n) {
      try {
        var r = t.updateQueue,
          o = r !== null ? r.lastEffect : null
        if (o !== null) {
          var a = o.next
          r = a
          do {
            if ((r.tag & e) === e) {
              var i = r.inst,
                l = i.destroy
              if (l !== void 0) {
                ;((i.destroy = void 0), (o = t))
                var s = n,
                  c = l
                try {
                  c()
                } catch (u) {
                  se(o, s, u)
                }
              }
            }
            r = r.next
          } while (r !== a)
        }
      } catch (u) {
        se(t, t.return, u)
      }
    }
    function HS(e) {
      var t = e.updateQueue
      if (t !== null) {
        var n = e.stateNode
        try {
          Fb(t, n)
        } catch (r) {
          se(e, e.return, r)
        }
      }
    }
    function VS(e, t, n) {
      ;((n.props = Va(e.type, e.memoizedProps)), (n.state = e.memoizedState))
      try {
        n.componentWillUnmount()
      } catch (r) {
        se(e, t, r)
      }
    }
    function vs(e, t) {
      try {
        var n = e.ref
        if (n !== null) {
          switch (e.tag) {
            case 26:
            case 27:
            case 5:
              var r = e.stateNode
              break
            case 30:
              r = e.stateNode
              break
            default:
              r = e.stateNode
          }
          typeof n == 'function' ? (e.refCleanup = n(r)) : (n.current = r)
        }
      } catch (o) {
        se(e, t, o)
      }
    }
    function xr(e, t) {
      var n = e.ref,
        r = e.refCleanup
      if (n !== null)
        if (typeof r == 'function')
          try {
            r()
          } catch (o) {
            se(e, t, o)
          } finally {
            ;((e.refCleanup = null),
              (e = e.alternate),
              e != null && (e.refCleanup = null))
          }
        else if (typeof n == 'function')
          try {
            n(null)
          } catch (o) {
            se(e, t, o)
          }
        else n.current = null
    }
    function US(e) {
      var t = e.type,
        n = e.memoizedProps,
        r = e.stateNode
      try {
        e: switch (t) {
          case 'button':
          case 'input':
          case 'select':
          case 'textarea':
            n.autoFocus && r.focus()
            break e
          case 'img':
            n.src ? (r.src = n.src) : n.srcSet && (r.srcset = n.srcSet)
        }
      } catch (o) {
        se(e, e.return, o)
      }
    }
    function cp(e, t, n) {
      try {
        var r = e.stateNode
        ;(OM(r, e.type, n, t), (r[Jt] = t))
      } catch (o) {
        se(e, e.return, o)
      }
    }
    function BS(e) {
      return (
        e.tag === 5 ||
        e.tag === 3 ||
        e.tag === 26 ||
        (e.tag === 27 && Io(e.type)) ||
        e.tag === 4
      )
    }
    function up(e) {
      e: for (;;) {
        for (; e.sibling === null; ) {
          if (e.return === null || BS(e.return)) return null
          e = e.return
        }
        for (
          e.sibling.return = e.return, e = e.sibling;
          e.tag !== 5 && e.tag !== 6 && e.tag !== 18;
        ) {
          if (
            (e.tag === 27 && Io(e.type)) ||
            e.flags & 2 ||
            e.child === null ||
            e.tag === 4
          )
            continue e
          ;((e.child.return = e), (e = e.child))
        }
        if (!(e.flags & 2)) return e.stateNode
      }
    }
    function Ip(e, t, n) {
      var r = e.tag
      if (r === 5 || r === 6)
        ((e = e.stateNode),
          t
            ? (n.nodeType === 9
                ? n.body
                : n.nodeName === 'HTML'
                  ? n.ownerDocument.body
                  : n
              ).insertBefore(e, t)
            : ((t =
                n.nodeType === 9
                  ? n.body
                  : n.nodeName === 'HTML'
                    ? n.ownerDocument.body
                    : n),
              t.appendChild(e),
              (n = n._reactRootContainer),
              n != null || t.onclick !== null || (t.onclick = Gr)))
      else if (
        r !== 4 &&
        (r === 27 && Io(e.type) && ((n = e.stateNode), (t = null)),
        (e = e.child),
        e !== null)
      )
        for (Ip(e, t, n), e = e.sibling; e !== null; )
          (Ip(e, t, n), (e = e.sibling))
    }
    function Pu(e, t, n) {
      var r = e.tag
      if (r === 5 || r === 6)
        ((e = e.stateNode), t ? n.insertBefore(e, t) : n.appendChild(e))
      else if (
        r !== 4 &&
        (r === 27 && Io(e.type) && (n = e.stateNode), (e = e.child), e !== null)
      )
        for (Pu(e, t, n), e = e.sibling; e !== null; )
          (Pu(e, t, n), (e = e.sibling))
    }
    function jS(e) {
      var t = e.stateNode,
        n = e.memoizedProps
      try {
        for (var r = e.type, o = t.attributes; o.length; )
          t.removeAttributeNode(o[0])
        ;(_t(t, r, n), (t[At] = e), (t[Jt] = n))
      } catch (a) {
        se(e, e.return, a)
      }
    }
    var Xr = !1,
      Je = !1,
      fp = !1,
      vv = typeof WeakSet == 'function' ? WeakSet : Set,
      ht = null
    function sM(e, t) {
      if (((e = e.containerInfo), (ah = Iu), (e = Ab(e)), Th(e))) {
        if ('selectionStart' in e)
          var n = { start: e.selectionStart, end: e.selectionEnd }
        else
          e: {
            n = ((n = e.ownerDocument) && n.defaultView) || window
            var r = n.getSelection && n.getSelection()
            if (r && r.rangeCount !== 0) {
              n = r.anchorNode
              var o = r.anchorOffset,
                a = r.focusNode
              r = r.focusOffset
              try {
                ;(n.nodeType, a.nodeType)
              } catch {
                n = null
                break e
              }
              var i = 0,
                l = -1,
                s = -1,
                c = 0,
                u = 0,
                m = e,
                f = null
              t: for (;;) {
                for (
                  var d;
                  m !== n || (o !== 0 && m.nodeType !== 3) || (l = i + o),
                    m !== a || (r !== 0 && m.nodeType !== 3) || (s = i + r),
                    m.nodeType === 3 && (i += m.nodeValue.length),
                    (d = m.firstChild) !== null;
                )
                  ((f = m), (m = d))
                for (;;) {
                  if (m === e) break t
                  if (
                    (f === n && ++c === o && (l = i),
                    f === a && ++u === r && (s = i),
                    (d = m.nextSibling) !== null)
                  )
                    break
                  ;((m = f), (f = m.parentNode))
                }
                m = d
              }
              n = l === -1 || s === -1 ? null : { start: l, end: s }
            } else n = null
          }
        n = n || { start: 0, end: 0 }
      } else n = null
      for (
        ih = { focusedElem: e, selectionRange: n }, Iu = !1, ht = t;
        ht !== null;
      )
        if (
          ((t = ht), (e = t.child), (t.subtreeFlags & 1028) !== 0 && e !== null)
        )
          ((e.return = t), (ht = e))
        else
          for (; ht !== null; ) {
            switch (((t = ht), (a = t.alternate), (e = t.flags), t.tag)) {
              case 0:
                if (
                  (e & 4) !== 0 &&
                  ((e = t.updateQueue),
                  (e = e !== null ? e.events : null),
                  e !== null)
                )
                  for (n = 0; n < e.length; n++)
                    ((o = e[n]), (o.ref.impl = o.nextImpl))
                break
              case 11:
              case 15:
                break
              case 1:
                if ((e & 1024) !== 0 && a !== null) {
                  ;((e = void 0),
                    (n = t),
                    (o = a.memoizedProps),
                    (a = a.memoizedState),
                    (r = n.stateNode))
                  try {
                    var b = Va(n.type, o)
                    ;((e = r.getSnapshotBeforeUpdate(b, a)),
                      (r.__reactInternalSnapshotBeforeUpdate = e))
                  } catch (v) {
                    se(n, n.return, v)
                  }
                }
                break
              case 3:
                if ((e & 1024) !== 0) {
                  if (
                    ((e = t.stateNode.containerInfo), (n = e.nodeType), n === 9)
                  )
                    sh(e)
                  else if (n === 1)
                    switch (e.nodeName) {
                      case 'HEAD':
                      case 'HTML':
                      case 'BODY':
                        sh(e)
                        break
                      default:
                        e.textContent = ''
                    }
                }
                break
              case 5:
              case 26:
              case 27:
              case 6:
              case 4:
              case 17:
                break
              default:
                if ((e & 1024) !== 0) throw Error(A(163))
            }
            if (((e = t.sibling), e !== null)) {
              ;((e.return = t.return), (ht = e))
              break
            }
            ht = t.return
          }
    }
    function $S(e, t, n) {
      var r = n.flags
      switch (n.tag) {
        case 0:
        case 11:
        case 15:
          ;(qr(e, n), r & 4 && Xs(5, n))
          break
        case 1:
          if ((qr(e, n), r & 4))
            if (((e = n.stateNode), t === null))
              try {
                e.componentDidMount()
              } catch (i) {
                se(n, n.return, i)
              }
            else {
              var o = Va(n.type, t.memoizedProps)
              t = t.memoizedState
              try {
                e.componentDidUpdate(
                  o,
                  t,
                  e.__reactInternalSnapshotBeforeUpdate
                )
              } catch (i) {
                se(n, n.return, i)
              }
            }
          ;(r & 64 && HS(n), r & 512 && vs(n, n.return))
          break
        case 3:
          if ((qr(e, n), r & 64 && ((e = n.updateQueue), e !== null))) {
            if (((t = null), n.child !== null))
              switch (n.child.tag) {
                case 27:
                case 5:
                  t = n.child.stateNode
                  break
                case 1:
                  t = n.child.stateNode
              }
            try {
              Fb(e, t)
            } catch (i) {
              se(n, n.return, i)
            }
          }
          break
        case 27:
          t === null && r & 4 && jS(n)
        case 26:
        case 5:
          ;(qr(e, n), t === null && r & 4 && US(n), r & 512 && vs(n, n.return))
          break
        case 12:
          qr(e, n)
          break
        case 31:
          ;(qr(e, n), r & 4 && kS(e, n))
          break
        case 13:
          ;(qr(e, n),
            r & 4 && FS(e, n),
            r & 64 &&
              ((e = n.memoizedState),
              e !== null &&
                ((e = e.dehydrated),
                e !== null && ((n = yM.bind(null, n)), HM(e, n)))))
          break
        case 22:
          if (((r = n.memoizedState !== null || Xr), !r)) {
            ;((t = (t !== null && t.memoizedState !== null) || Je), (o = Xr))
            var a = Je
            ;((Xr = r),
              (Je = t) && !a
                ? kr(e, n, (n.subtreeFlags & 8772) !== 0)
                : qr(e, n),
              (Xr = o),
              (Je = a))
          }
          break
        case 30:
          break
        default:
          qr(e, n)
      }
    }
    function PS(e) {
      var t = e.alternate
      ;(t !== null && ((e.alternate = null), PS(t)),
        (e.child = null),
        (e.deletions = null),
        (e.sibling = null),
        e.tag === 5 && ((t = e.stateNode), t !== null && bh(t)),
        (e.stateNode = null),
        (e.return = null),
        (e.dependencies = null),
        (e.memoizedProps = null),
        (e.memoizedState = null),
        (e.pendingProps = null),
        (e.stateNode = null),
        (e.updateQueue = null))
    }
    var _e = null,
      Zt = !1
    function Pr(e, t, n) {
      for (n = n.child; n !== null; ) (qS(e, t, n), (n = n.sibling))
    }
    function qS(e, t, n) {
      if (gn && typeof gn.onCommitFiberUnmount == 'function')
        try {
          gn.onCommitFiberUnmount(Bs, n)
        } catch {}
      switch (n.tag) {
        case 26:
          ;(Je || xr(n, t),
            Pr(e, t, n),
            n.memoizedState
              ? n.memoizedState.count--
              : n.stateNode && ((n = n.stateNode), n.parentNode.removeChild(n)))
          break
        case 27:
          Je || xr(n, t)
          var r = _e,
            o = Zt
          ;(Io(n.type) && ((_e = n.stateNode), (Zt = !1)),
            Pr(e, t, n),
            Es(n.stateNode),
            (_e = r),
            (Zt = o))
          break
        case 5:
          Je || xr(n, t)
        case 6:
          if (
            ((r = _e),
            (o = Zt),
            (_e = null),
            Pr(e, t, n),
            (_e = r),
            (Zt = o),
            _e !== null)
          )
            if (Zt)
              try {
                ;(_e.nodeType === 9
                  ? _e.body
                  : _e.nodeName === 'HTML'
                    ? _e.ownerDocument.body
                    : _e
                ).removeChild(n.stateNode)
              } catch (a) {
                se(n, t, a)
              }
            else
              try {
                _e.removeChild(n.stateNode)
              } catch (a) {
                se(n, t, a)
              }
          break
        case 18:
          _e !== null &&
            (Zt
              ? ((e = _e),
                Dv(
                  e.nodeType === 9
                    ? e.body
                    : e.nodeName === 'HTML'
                      ? e.ownerDocument.body
                      : e,
                  n.stateNode
                ),
                nl(e))
              : Dv(_e, n.stateNode))
          break
        case 4:
          ;((r = _e),
            (o = Zt),
            (_e = n.stateNode.containerInfo),
            (Zt = !0),
            Pr(e, t, n),
            (_e = r),
            (Zt = o))
          break
        case 0:
        case 11:
        case 14:
        case 15:
          ;(Qo(2, n, t), Je || Qo(4, n, t), Pr(e, t, n))
          break
        case 1:
          ;(Je ||
            (xr(n, t),
            (r = n.stateNode),
            typeof r.componentWillUnmount == 'function' && VS(n, t, r)),
            Pr(e, t, n))
          break
        case 21:
          Pr(e, t, n)
          break
        case 22:
          ;((Je = (r = Je) || n.memoizedState !== null), Pr(e, t, n), (Je = r))
          break
        default:
          Pr(e, t, n)
      }
    }
    function kS(e, t) {
      if (
        t.memoizedState === null &&
        ((e = t.alternate), e !== null && ((e = e.memoizedState), e !== null))
      ) {
        e = e.dehydrated
        try {
          nl(e)
        } catch (n) {
          se(t, t.return, n)
        }
      }
    }
    function FS(e, t) {
      if (
        t.memoizedState === null &&
        ((e = t.alternate),
        e !== null &&
          ((e = e.memoizedState),
          e !== null && ((e = e.dehydrated), e !== null)))
      )
        try {
          nl(e)
        } catch (n) {
          se(t, t.return, n)
        }
    }
    function cM(e) {
      switch (e.tag) {
        case 31:
        case 13:
        case 19:
          var t = e.stateNode
          return (t === null && (t = e.stateNode = new vv()), t)
        case 22:
          return (
            (e = e.stateNode),
            (t = e._retryCache),
            t === null && (t = e._retryCache = new vv()),
            t
          )
        default:
          throw Error(A(435, e.tag))
      }
    }
    function ou(e, t) {
      var n = cM(e)
      t.forEach(function (r) {
        if (!n.has(r)) {
          n.add(r)
          var o = vM.bind(null, e, r)
          r.then(o, o)
        }
      })
    }
    function Kt(e, t) {
      var n = t.deletions
      if (n !== null)
        for (var r = 0; r < n.length; r++) {
          var o = n[r],
            a = e,
            i = t,
            l = i
          e: for (; l !== null; ) {
            switch (l.tag) {
              case 27:
                if (Io(l.type)) {
                  ;((_e = l.stateNode), (Zt = !1))
                  break e
                }
                break
              case 5:
                ;((_e = l.stateNode), (Zt = !1))
                break e
              case 3:
              case 4:
                ;((_e = l.stateNode.containerInfo), (Zt = !0))
                break e
            }
            l = l.return
          }
          if (_e === null) throw Error(A(160))
          ;(qS(a, i, o),
            (_e = null),
            (Zt = !1),
            (a = o.alternate),
            a !== null && (a.return = null),
            (o.return = null))
        }
      if (t.subtreeFlags & 13886)
        for (t = t.child; t !== null; ) (XS(t, e), (t = t.sibling))
    }
    var tr = null
    function XS(e, t) {
      var n = e.alternate,
        r = e.flags
      switch (e.tag) {
        case 0:
        case 11:
        case 14:
        case 15:
          ;(Kt(t, e),
            Qt(e),
            r & 4 && (Qo(3, e, e.return), Xs(3, e), Qo(5, e, e.return)))
          break
        case 1:
          ;(Kt(t, e),
            Qt(e),
            r & 512 && (Je || n === null || xr(n, n.return)),
            r & 64 &&
              Xr &&
              ((e = e.updateQueue),
              e !== null &&
                ((r = e.callbacks),
                r !== null &&
                  ((n = e.shared.hiddenCallbacks),
                  (e.shared.hiddenCallbacks = n === null ? r : n.concat(r))))))
          break
        case 26:
          var o = tr
          if (
            (Kt(t, e),
            Qt(e),
            r & 512 && (Je || n === null || xr(n, n.return)),
            r & 4)
          ) {
            var a = n !== null ? n.memoizedState : null
            if (((r = e.memoizedState), n === null))
              if (r === null)
                if (e.stateNode === null) {
                  e: {
                    ;((r = e.type),
                      (n = e.memoizedProps),
                      (o = o.ownerDocument || o))
                    t: switch (r) {
                      case 'title':
                        ;((a = o.getElementsByTagName('title')[0]),
                          (!a ||
                            a[Ps] ||
                            a[At] ||
                            a.namespaceURI === 'http://www.w3.org/2000/svg' ||
                            a.hasAttribute('itemprop')) &&
                            ((a = o.createElement(r)),
                            o.head.insertBefore(
                              a,
                              o.querySelector('head > title')
                            )),
                          _t(a, r, n),
                          (a[At] = e),
                          gt(a),
                          (r = a))
                        break e
                      case 'link':
                        var i = $v('link', 'href', o).get(r + (n.href || ''))
                        if (i) {
                          for (var l = 0; l < i.length; l++)
                            if (
                              ((a = i[l]),
                              a.getAttribute('href') ===
                                (n.href == null || n.href === ''
                                  ? null
                                  : n.href) &&
                                a.getAttribute('rel') ===
                                  (n.rel == null ? null : n.rel) &&
                                a.getAttribute('title') ===
                                  (n.title == null ? null : n.title) &&
                                a.getAttribute('crossorigin') ===
                                  (n.crossOrigin == null
                                    ? null
                                    : n.crossOrigin))
                            ) {
                              i.splice(l, 1)
                              break t
                            }
                        }
                        ;((a = o.createElement(r)),
                          _t(a, r, n),
                          o.head.appendChild(a))
                        break
                      case 'meta':
                        if (
                          (i = $v('meta', 'content', o).get(
                            r + (n.content || '')
                          ))
                        ) {
                          for (l = 0; l < i.length; l++)
                            if (
                              ((a = i[l]),
                              a.getAttribute('content') ===
                                (n.content == null ? null : '' + n.content) &&
                                a.getAttribute('name') ===
                                  (n.name == null ? null : n.name) &&
                                a.getAttribute('property') ===
                                  (n.property == null ? null : n.property) &&
                                a.getAttribute('http-equiv') ===
                                  (n.httpEquiv == null ? null : n.httpEquiv) &&
                                a.getAttribute('charset') ===
                                  (n.charSet == null ? null : n.charSet))
                            ) {
                              i.splice(l, 1)
                              break t
                            }
                        }
                        ;((a = o.createElement(r)),
                          _t(a, r, n),
                          o.head.appendChild(a))
                        break
                      default:
                        throw Error(A(468, r))
                    }
                    ;((a[At] = e), gt(a), (r = a))
                  }
                  e.stateNode = r
                } else Pv(o, e.type, e.stateNode)
              else e.stateNode = jv(o, r, e.memoizedProps)
            else
              a !== r
                ? (a === null
                    ? n.stateNode !== null &&
                      ((n = n.stateNode), n.parentNode.removeChild(n))
                    : a.count--,
                  r === null
                    ? Pv(o, e.type, e.stateNode)
                    : jv(o, r, e.memoizedProps))
                : r === null &&
                  e.stateNode !== null &&
                  cp(e, e.memoizedProps, n.memoizedProps)
          }
          break
        case 27:
          ;(Kt(t, e),
            Qt(e),
            r & 512 && (Je || n === null || xr(n, n.return)),
            n !== null && r & 4 && cp(e, e.memoizedProps, n.memoizedProps))
          break
        case 5:
          if (
            (Kt(t, e),
            Qt(e),
            r & 512 && (Je || n === null || xr(n, n.return)),
            e.flags & 32)
          ) {
            o = e.stateNode
            try {
              Ki(o, '')
            } catch (b) {
              se(e, e.return, b)
            }
          }
          ;(r & 4 &&
            e.stateNode != null &&
            ((o = e.memoizedProps), cp(e, o, n !== null ? n.memoizedProps : o)),
            r & 1024 && (fp = !0))
          break
        case 6:
          if ((Kt(t, e), Qt(e), r & 4)) {
            if (e.stateNode === null) throw Error(A(162))
            ;((r = e.memoizedProps), (n = e.stateNode))
            try {
              n.nodeValue = r
            } catch (b) {
              se(e, e.return, b)
            }
          }
          break
        case 3:
          if (
            ((Eu = null),
            (o = tr),
            (tr = Qu(t.containerInfo)),
            Kt(t, e),
            (tr = o),
            Qt(e),
            r & 4 && n !== null && n.memoizedState.isDehydrated)
          )
            try {
              nl(t.containerInfo)
            } catch (b) {
              se(e, e.return, b)
            }
          fp && ((fp = !1), YS(e))
          break
        case 4:
          ;((r = tr),
            (tr = Qu(e.stateNode.containerInfo)),
            Kt(t, e),
            Qt(e),
            (tr = r))
          break
        case 12:
          ;(Kt(t, e), Qt(e))
          break
        case 31:
          ;(Kt(t, e),
            Qt(e),
            r & 4 &&
              ((r = e.updateQueue),
              r !== null && ((e.updateQueue = null), ou(e, r))))
          break
        case 13:
          ;(Kt(t, e),
            Qt(e),
            e.child.flags & 8192 &&
              (e.memoizedState !== null) !=
                (n !== null && n.memoizedState !== null) &&
              (mf = hn()),
            r & 4 &&
              ((r = e.updateQueue),
              r !== null && ((e.updateQueue = null), ou(e, r))))
          break
        case 22:
          o = e.memoizedState !== null
          var s = n !== null && n.memoizedState !== null,
            c = Xr,
            u = Je
          if (
            ((Xr = c || o),
            (Je = u || s),
            Kt(t, e),
            (Je = u),
            (Xr = c),
            Qt(e),
            r & 8192)
          )
            e: for (
              t = e.stateNode,
                t._visibility = o ? t._visibility & -2 : t._visibility | 1,
                o && (n === null || s || Xr || Je || Aa(e)),
                n = null,
                t = e;
              ;
            ) {
              if (t.tag === 5 || t.tag === 26) {
                if (n === null) {
                  s = n = t
                  try {
                    if (((a = s.stateNode), o))
                      ((i = a.style),
                        typeof i.setProperty == 'function'
                          ? i.setProperty('display', 'none', 'important')
                          : (i.display = 'none'))
                    else {
                      l = s.stateNode
                      var m = s.memoizedProps.style,
                        f =
                          m != null && m.hasOwnProperty('display')
                            ? m.display
                            : null
                      l.style.display =
                        f == null || typeof f == 'boolean'
                          ? ''
                          : ('' + f).trim()
                    }
                  } catch (b) {
                    se(s, s.return, b)
                  }
                }
              } else if (t.tag === 6) {
                if (n === null) {
                  s = t
                  try {
                    s.stateNode.nodeValue = o ? '' : s.memoizedProps
                  } catch (b) {
                    se(s, s.return, b)
                  }
                }
              } else if (t.tag === 18) {
                if (n === null) {
                  s = t
                  try {
                    var d = s.stateNode
                    o ? Lv(d, !0) : Lv(s.stateNode, !1)
                  } catch (b) {
                    se(s, s.return, b)
                  }
                }
              } else if (
                ((t.tag !== 22 && t.tag !== 23) ||
                  t.memoizedState === null ||
                  t === e) &&
                t.child !== null
              ) {
                ;((t.child.return = t), (t = t.child))
                continue
              }
              if (t === e) break e
              for (; t.sibling === null; ) {
                if (t.return === null || t.return === e) break e
                ;(n === t && (n = null), (t = t.return))
              }
              ;(n === t && (n = null),
                (t.sibling.return = t.return),
                (t = t.sibling))
            }
          r & 4 &&
            ((r = e.updateQueue),
            r !== null &&
              ((n = r.retryQueue),
              n !== null && ((r.retryQueue = null), ou(e, n))))
          break
        case 19:
          ;(Kt(t, e),
            Qt(e),
            r & 4 &&
              ((r = e.updateQueue),
              r !== null && ((e.updateQueue = null), ou(e, r))))
          break
        case 30:
          break
        case 21:
          break
        default:
          ;(Kt(t, e), Qt(e))
      }
    }
    function Qt(e) {
      var t = e.flags
      if (t & 2) {
        try {
          for (var n, r = e.return; r !== null; ) {
            if (BS(r)) {
              n = r
              break
            }
            r = r.return
          }
          if (n == null) throw Error(A(160))
          switch (n.tag) {
            case 27:
              var o = n.stateNode,
                a = up(e)
              Pu(e, a, o)
              break
            case 5:
              var i = n.stateNode
              n.flags & 32 && (Ki(i, ''), (n.flags &= -33))
              var l = up(e)
              Pu(e, l, i)
              break
            case 3:
            case 4:
              var s = n.stateNode.containerInfo,
                c = up(e)
              Ip(e, c, s)
              break
            default:
              throw Error(A(161))
          }
        } catch (u) {
          se(e, e.return, u)
        }
        e.flags &= -3
      }
      t & 4096 && (e.flags &= -4097)
    }
    function YS(e) {
      if (e.subtreeFlags & 1024)
        for (e = e.child; e !== null; ) {
          var t = e
          ;(YS(t),
            t.tag === 5 && t.flags & 1024 && t.stateNode.reset(),
            (e = e.sibling))
        }
    }
    function qr(e, t) {
      if (t.subtreeFlags & 8772)
        for (t = t.child; t !== null; ) ($S(e, t.alternate, t), (t = t.sibling))
    }
    function Aa(e) {
      for (e = e.child; e !== null; ) {
        var t = e
        switch (t.tag) {
          case 0:
          case 11:
          case 14:
          case 15:
            ;(Qo(4, t, t.return), Aa(t))
            break
          case 1:
            xr(t, t.return)
            var n = t.stateNode
            ;(typeof n.componentWillUnmount == 'function' && VS(t, t.return, n),
              Aa(t))
            break
          case 27:
            Es(t.stateNode)
          case 26:
          case 5:
            ;(xr(t, t.return), Aa(t))
            break
          case 22:
            t.memoizedState === null && Aa(t)
            break
          case 30:
            Aa(t)
            break
          default:
            Aa(t)
        }
        e = e.sibling
      }
    }
    function kr(e, t, n) {
      for (n = n && (t.subtreeFlags & 8772) !== 0, t = t.child; t !== null; ) {
        var r = t.alternate,
          o = e,
          a = t,
          i = a.flags
        switch (a.tag) {
          case 0:
          case 11:
          case 15:
            ;(kr(o, a, n), Xs(4, a))
            break
          case 1:
            if (
              (kr(o, a, n),
              (r = a),
              (o = r.stateNode),
              typeof o.componentDidMount == 'function')
            )
              try {
                o.componentDidMount()
              } catch (c) {
                se(r, r.return, c)
              }
            if (((r = a), (o = r.updateQueue), o !== null)) {
              var l = r.stateNode
              try {
                var s = o.shared.hiddenCallbacks
                if (s !== null)
                  for (
                    o.shared.hiddenCallbacks = null, o = 0;
                    o < s.length;
                    o++
                  )
                    kb(s[o], l)
              } catch (c) {
                se(r, r.return, c)
              }
            }
            ;(n && i & 64 && HS(a), vs(a, a.return))
            break
          case 27:
            jS(a)
          case 26:
          case 5:
            ;(kr(o, a, n), n && r === null && i & 4 && US(a), vs(a, a.return))
            break
          case 12:
            kr(o, a, n)
            break
          case 31:
            ;(kr(o, a, n), n && i & 4 && kS(o, a))
            break
          case 13:
            ;(kr(o, a, n), n && i & 4 && FS(o, a))
            break
          case 22:
            ;(a.memoizedState === null && kr(o, a, n), vs(a, a.return))
            break
          case 30:
            break
          default:
            kr(o, a, n)
        }
        t = t.sibling
      }
    }
    function Wh(e, t) {
      var n = null
      ;(e !== null &&
        e.memoizedState !== null &&
        e.memoizedState.cachePool !== null &&
        (n = e.memoizedState.cachePool.pool),
        (e = null),
        t.memoizedState !== null &&
          t.memoizedState.cachePool !== null &&
          (e = t.memoizedState.cachePool.pool),
        e !== n && (e != null && e.refCount++, n != null && ks(n)))
    }
    function Ih(e, t) {
      ;((e = null),
        t.alternate !== null && (e = t.alternate.memoizedState.cache),
        (t = t.memoizedState.cache),
        t !== e && (t.refCount++, e != null && ks(e)))
    }
    function er(e, t, n, r) {
      if (t.subtreeFlags & 10256)
        for (t = t.child; t !== null; ) (GS(e, t, n, r), (t = t.sibling))
    }
    function GS(e, t, n, r) {
      var o = t.flags
      switch (t.tag) {
        case 0:
        case 11:
        case 15:
          ;(er(e, t, n, r), o & 2048 && Xs(9, t))
          break
        case 1:
          er(e, t, n, r)
          break
        case 3:
          ;(er(e, t, n, r),
            o & 2048 &&
              ((e = null),
              t.alternate !== null && (e = t.alternate.memoizedState.cache),
              (t = t.memoizedState.cache),
              t !== e && (t.refCount++, e != null && ks(e))))
          break
        case 12:
          if (o & 2048) {
            ;(er(e, t, n, r), (e = t.stateNode))
            try {
              var a = t.memoizedProps,
                i = a.id,
                l = a.onPostCommit
              typeof l == 'function' &&
                l(
                  i,
                  t.alternate === null ? 'mount' : 'update',
                  e.passiveEffectDuration,
                  -0
                )
            } catch (s) {
              se(t, t.return, s)
            }
          } else er(e, t, n, r)
          break
        case 31:
          er(e, t, n, r)
          break
        case 13:
          er(e, t, n, r)
          break
        case 23:
          break
        case 22:
          ;((a = t.stateNode),
            (i = t.alternate),
            t.memoizedState !== null
              ? a._visibility & 2
                ? er(e, t, n, r)
                : bs(e, t)
              : a._visibility & 2
                ? er(e, t, n, r)
                : ((a._visibility |= 2),
                  Ti(e, t, n, r, (t.subtreeFlags & 10256) !== 0 || !1)),
            o & 2048 && Wh(i, t))
          break
        case 24:
          ;(er(e, t, n, r), o & 2048 && Ih(t.alternate, t))
          break
        default:
          er(e, t, n, r)
      }
    }
    function Ti(e, t, n, r, o) {
      for (
        o = o && ((t.subtreeFlags & 10256) !== 0 || !1), t = t.child;
        t !== null;
      ) {
        var a = e,
          i = t,
          l = n,
          s = r,
          c = i.flags
        switch (i.tag) {
          case 0:
          case 11:
          case 15:
            ;(Ti(a, i, l, s, o), Xs(8, i))
            break
          case 23:
            break
          case 22:
            var u = i.stateNode
            ;(i.memoizedState !== null
              ? u._visibility & 2
                ? Ti(a, i, l, s, o)
                : bs(a, i)
              : ((u._visibility |= 2), Ti(a, i, l, s, o)),
              o && c & 2048 && Wh(i.alternate, i))
            break
          case 24:
            ;(Ti(a, i, l, s, o), o && c & 2048 && Ih(i.alternate, i))
            break
          default:
            Ti(a, i, l, s, o)
        }
        t = t.sibling
      }
    }
    function bs(e, t) {
      if (t.subtreeFlags & 10256)
        for (t = t.child; t !== null; ) {
          var n = e,
            r = t,
            o = r.flags
          switch (r.tag) {
            case 22:
              ;(bs(n, r), o & 2048 && Wh(r.alternate, r))
              break
            case 24:
              ;(bs(n, r), o & 2048 && Ih(r.alternate, r))
              break
            default:
              bs(n, r)
          }
          t = t.sibling
        }
    }
    var cs = 8192
    function Ri(e, t, n) {
      if (e.subtreeFlags & cs)
        for (e = e.child; e !== null; ) (KS(e, t, n), (e = e.sibling))
    }
    function KS(e, t, n) {
      switch (e.tag) {
        case 26:
          ;(Ri(e, t, n),
            e.flags & cs &&
              e.memoizedState !== null &&
              GM(n, tr, e.memoizedState, e.memoizedProps))
          break
        case 5:
          Ri(e, t, n)
          break
        case 3:
        case 4:
          var r = tr
          ;((tr = Qu(e.stateNode.containerInfo)), Ri(e, t, n), (tr = r))
          break
        case 22:
          e.memoizedState === null &&
            ((r = e.alternate),
            r !== null && r.memoizedState !== null
              ? ((r = cs), (cs = 16777216), Ri(e, t, n), (cs = r))
              : Ri(e, t, n))
          break
        default:
          Ri(e, t, n)
      }
    }
    function QS(e) {
      var t = e.alternate
      if (t !== null && ((e = t.child), e !== null)) {
        t.child = null
        do ((t = e.sibling), (e.sibling = null), (e = t))
        while (e !== null)
      }
    }
    function ns(e) {
      var t = e.deletions
      if ((e.flags & 16) !== 0) {
        if (t !== null)
          for (var n = 0; n < t.length; n++) {
            var r = t[n]
            ;((ht = r), WS(r, e))
          }
        QS(e)
      }
      if (e.subtreeFlags & 10256)
        for (e = e.child; e !== null; ) (ZS(e), (e = e.sibling))
    }
    function ZS(e) {
      switch (e.tag) {
        case 0:
        case 11:
        case 15:
          ;(ns(e), e.flags & 2048 && Qo(9, e, e.return))
          break
        case 3:
          ns(e)
          break
        case 12:
          ns(e)
          break
        case 22:
          var t = e.stateNode
          e.memoizedState !== null &&
          t._visibility & 2 &&
          (e.return === null || e.return.tag !== 13)
            ? ((t._visibility &= -3), Su(e))
            : ns(e)
          break
        default:
          ns(e)
      }
    }
    function Su(e) {
      var t = e.deletions
      if ((e.flags & 16) !== 0) {
        if (t !== null)
          for (var n = 0; n < t.length; n++) {
            var r = t[n]
            ;((ht = r), WS(r, e))
          }
        QS(e)
      }
      for (e = e.child; e !== null; ) {
        switch (((t = e), t.tag)) {
          case 0:
          case 11:
          case 15:
            ;(Qo(8, t, t.return), Su(t))
            break
          case 22:
            ;((n = t.stateNode),
              n._visibility & 2 && ((n._visibility &= -3), Su(t)))
            break
          default:
            Su(t)
        }
        e = e.sibling
      }
    }
    function WS(e, t) {
      for (; ht !== null; ) {
        var n = ht
        switch (n.tag) {
          case 0:
          case 11:
          case 15:
            Qo(8, n, t)
            break
          case 23:
          case 22:
            if (
              n.memoizedState !== null &&
              n.memoizedState.cachePool !== null
            ) {
              var r = n.memoizedState.cachePool.pool
              r != null && r.refCount++
            }
            break
          case 24:
            ks(n.memoizedState.cache)
        }
        if (((r = n.child), r !== null)) ((r.return = n), (ht = r))
        else
          e: for (n = e; ht !== null; ) {
            r = ht
            var o = r.sibling,
              a = r.return
            if ((PS(r), r === n)) {
              ht = null
              break e
            }
            if (o !== null) {
              ;((o.return = a), (ht = o))
              break e
            }
            ht = a
          }
      }
    }
    var uM = {
        getCacheForType: function (e) {
          var t = Mt(et),
            n = t.data.get(e)
          return (n === void 0 && ((n = e()), t.data.set(e, n)), n)
        },
        cacheSignal: function () {
          return Mt(et).controller.signal
        }
      },
      fM = typeof WeakMap == 'function' ? WeakMap : Map,
      oe = 0,
      ye = null,
      G = null,
      Q = 0,
      le = 0,
      fn = null,
      Ho = !1,
      ll = !1,
      Jh = !1,
      no = 0,
      je = 0,
      Zo = 0,
      Na = 0,
      eg = 0,
      pn = 0,
      Ii = 0,
      Ss = null,
      Wt = null,
      Jp = !1,
      mf = 0,
      IS = 0,
      qu = 1 / 0,
      ku = null,
      qo = null,
      it = 0,
      ko = null,
      Ji = null,
      Wr = 0,
      eh = 0,
      th = null,
      JS = null,
      xs = 0,
      nh = null
    function vn() {
      return (oe & 2) !== 0 && Q !== 0 ? Q & -Q : H.T !== null ? ng() : sb()
    }
    function ex() {
      if (pn === 0)
        if ((Q & 536870912) === 0 || W) {
          var e = Kc
          ;((Kc <<= 1), (Kc & 3932160) === 0 && (Kc = 262144), (pn = e))
        } else pn = 536870912
      return ((e = Sn.current), e !== null && (e.flags |= 32), pn)
    }
    function It(e, t, n) {
      ;(((e === ye && (le === 2 || le === 9)) ||
        e.cancelPendingCommit !== null) &&
        (el(e, 0), Vo(e, Q, pn, !1)),
        $s(e, n),
        ((oe & 2) === 0 || e !== ye) &&
          (e === ye &&
            ((oe & 2) === 0 && (Na |= n), je === 4 && Vo(e, Q, pn, !1)),
          Rr(e)))
    }
    function tx(e, t, n) {
      if ((oe & 6) !== 0) throw Error(A(327))
      var r = (!n && (t & 127) === 0 && (t & e.expiredLanes) === 0) || js(e, t),
        o = r ? pM(e, t) : mp(e, t, !0),
        a = r
      do {
        if (o === 0) {
          ll && !r && Vo(e, t, 0, !1)
          break
        } else {
          if (((n = e.current.alternate), a && !mM(n))) {
            ;((o = mp(e, t, !1)), (a = !1))
            continue
          }
          if (o === 2) {
            if (((a = t), e.errorRecoveryDisabledLanes & a)) var i = 0
            else
              ((i = e.pendingLanes & -536870913),
                (i = i !== 0 ? i : i & 536870912 ? 536870912 : 0))
            if (i !== 0) {
              t = i
              e: {
                var l = e
                o = Ss
                var s = l.current.memoizedState.isDehydrated
                if (
                  (s && (el(l, i).flags |= 256), (i = mp(l, i, !1)), i !== 2)
                ) {
                  if (Jh && !s) {
                    ;((l.errorRecoveryDisabledLanes |= a), (Na |= a), (o = 4))
                    break e
                  }
                  ;((a = Wt),
                    (Wt = o),
                    a !== null &&
                      (Wt === null ? (Wt = a) : Wt.push.apply(Wt, a)))
                }
                o = i
              }
              if (((a = !1), o !== 2)) continue
            }
          }
          if (o === 1) {
            ;(el(e, 0), Vo(e, t, 0, !0))
            break
          }
          e: {
            switch (((r = e), (a = o), a)) {
              case 0:
              case 1:
                throw Error(A(345))
              case 4:
                if ((t & 4194048) !== t) break
              case 6:
                Vo(r, t, pn, !Ho)
                break e
              case 2:
                Wt = null
                break
              case 3:
              case 5:
                break
              default:
                throw Error(A(329))
            }
            if ((t & 62914560) === t && ((o = mf + 300 - hn()), 10 < o)) {
              if ((Vo(r, t, pn, !Ho), ef(r, 0, !0) !== 0)) break e
              ;((Wr = t),
                (r.timeoutHandle = xx(
                  bv.bind(
                    null,
                    r,
                    n,
                    Wt,
                    ku,
                    Jp,
                    t,
                    pn,
                    Na,
                    Ii,
                    Ho,
                    a,
                    'Throttled',
                    -0,
                    0
                  ),
                  o
                )))
              break e
            }
            bv(r, n, Wt, ku, Jp, t, pn, Na, Ii, Ho, a, null, -0, 0)
          }
        }
        break
      } while (!0)
      Rr(e)
    }
    function bv(e, t, n, r, o, a, i, l, s, c, u, m, f, d) {
      if (
        ((e.timeoutHandle = -1),
        (m = t.subtreeFlags),
        m & 8192 || (m & 16785408) === 16785408)
      ) {
        ;((m = {
          stylesheets: null,
          count: 0,
          imgCount: 0,
          imgBytes: 0,
          suspenseyImages: [],
          waitingForImages: !0,
          waitingForViewTransition: !1,
          unsuspend: Gr
        }),
          KS(t, a, m))
        var b =
          (a & 62914560) === a ? mf - hn() : (a & 4194048) === a ? IS - hn() : 0
        if (((b = KM(m, b)), b !== null)) {
          ;((Wr = a),
            (e.cancelPendingCommit = b(
              xv.bind(null, e, t, a, n, r, o, i, l, s, u, m, null, f, d)
            )),
            Vo(e, a, i, !c))
          return
        }
      }
      xv(e, t, a, n, r, o, i, l, s)
    }
    function mM(e) {
      for (var t = e; ; ) {
        var n = t.tag
        if (
          (n === 0 || n === 11 || n === 15) &&
          t.flags & 16384 &&
          ((n = t.updateQueue), n !== null && ((n = n.stores), n !== null))
        )
          for (var r = 0; r < n.length; r++) {
            var o = n[r],
              a = o.getSnapshot
            o = o.value
            try {
              if (!bn(a(), o)) return !1
            } catch {
              return !1
            }
          }
        if (((n = t.child), t.subtreeFlags & 16384 && n !== null))
          ((n.return = t), (t = n))
        else {
          if (t === e) break
          for (; t.sibling === null; ) {
            if (t.return === null || t.return === e) return !0
            t = t.return
          }
          ;((t.sibling.return = t.return), (t = t.sibling))
        }
      }
      return !0
    }
    function Vo(e, t, n, r) {
      ;((t &= ~eg),
        (t &= ~Na),
        (e.suspendedLanes |= t),
        (e.pingedLanes &= ~t),
        r && (e.warmLanes |= t),
        (r = e.expirationTimes))
      for (var o = t; 0 < o; ) {
        var a = 31 - yn(o),
          i = 1 << a
        ;((r[a] = -1), (o &= ~i))
      }
      n !== 0 && ab(e, n, t)
    }
    function df() {
      return (oe & 6) === 0 ? (Ys(0, !1), !1) : !0
    }
    function tg() {
      if (G !== null) {
        if (le === 0) var e = G.return
        else ((e = G), (Kr = Pa = null), $h(e), (ki = null), (_s = 0), (e = G))
        for (; e !== null; ) (LS(e.alternate, e), (e = e.return))
        G = null
      }
    }
    function el(e, t) {
      var n = e.timeoutHandle
      ;(n !== -1 && ((e.timeoutHandle = -1), wM(n)),
        (n = e.cancelPendingCommit),
        n !== null && ((e.cancelPendingCommit = null), n()),
        (Wr = 0),
        tg(),
        (ye = e),
        (G = n = Qr(e.current, null)),
        (Q = t),
        (le = 0),
        (fn = null),
        (Ho = !1),
        (ll = js(e, t)),
        (Jh = !1),
        (Ii = pn = eg = Na = Zo = je = 0),
        (Wt = Ss = null),
        (Jp = !1),
        (t & 8) !== 0 && (t |= t & 32))
      var r = e.entangledLanes
      if (r !== 0)
        for (e = e.entanglements, r &= t; 0 < r; ) {
          var o = 31 - yn(r),
            a = 1 << o
          ;((t |= e[o]), (r &= ~a))
        }
      return ((no = t), of(), n)
    }
    function nx(e, t) {
      ;(($ = null),
        (H.H = Ns),
        t === il || t === lf
          ? ((t = W1()), (le = 3))
          : t === Dh
            ? ((t = W1()), (le = 4))
            : (le =
                t === Qh
                  ? 8
                  : t !== null &&
                      typeof t == 'object' &&
                      typeof t.then == 'function'
                    ? 6
                    : 1),
        (fn = t),
        G === null && ((je = 1), ju(e, Un(t, e.current))))
    }
    function rx() {
      var e = Sn.current
      return e === null
        ? !0
        : (Q & 4194048) === Q
          ? jn === null
          : (Q & 62914560) === Q || (Q & 536870912) !== 0
            ? e === jn
            : !1
    }
    function ox() {
      var e = H.H
      return ((H.H = Ns), e === null ? Ns : e)
    }
    function ax() {
      var e = H.A
      return ((H.A = uM), e)
    }
    function Fu() {
      ;((je = 4),
        Ho || ((Q & 4194048) !== Q && Sn.current !== null) || (ll = !0),
        ((Zo & 134217727) === 0 && (Na & 134217727) === 0) ||
          ye === null ||
          Vo(ye, Q, pn, !1))
    }
    function mp(e, t, n) {
      var r = oe
      oe |= 2
      var o = ox(),
        a = ax()
      ;((ye !== e || Q !== t) && ((ku = null), el(e, t)), (t = !1))
      var i = je
      e: do
        try {
          if (le !== 0 && G !== null) {
            var l = G,
              s = fn
            switch (le) {
              case 8:
                ;(tg(), (i = 6))
                break e
              case 3:
              case 2:
              case 9:
              case 6:
                Sn.current === null && (t = !0)
                var c = le
                if (((le = 0), (fn = null), Bi(e, l, s, c), n && ll)) {
                  i = 0
                  break e
                }
                break
              default:
                ;((c = le), (le = 0), (fn = null), Bi(e, l, s, c))
            }
          }
          ;(dM(), (i = je))
          break
        } catch (u) {
          nx(e, u)
        }
      while (!0)
      return (
        t && e.shellSuspendCounter++,
        (Kr = Pa = null),
        (oe = r),
        (H.H = o),
        (H.A = a),
        G === null && ((ye = null), (Q = 0), of()),
        i
      )
    }
    function dM() {
      for (; G !== null; ) ix(G)
    }
    function pM(e, t) {
      var n = oe
      oe |= 2
      var r = ox(),
        o = ax()
      ye !== e || Q !== t
        ? ((ku = null), (qu = hn() + 500), el(e, t))
        : (ll = js(e, t))
      e: do
        try {
          if (le !== 0 && G !== null) {
            t = G
            var a = fn
            t: switch (le) {
              case 1:
                ;((le = 0), (fn = null), Bi(e, t, a, 1))
                break
              case 2:
              case 9:
                if (Z1(a)) {
                  ;((le = 0), (fn = null), Sv(t))
                  break
                }
                ;((t = function () {
                  ;((le !== 2 && le !== 9) || ye !== e || (le = 7), Rr(e))
                }),
                  a.then(t, t))
                break e
              case 3:
                le = 7
                break e
              case 4:
                le = 5
                break e
              case 7:
                Z1(a)
                  ? ((le = 0), (fn = null), Sv(t))
                  : ((le = 0), (fn = null), Bi(e, t, a, 7))
                break
              case 5:
                var i = null
                switch (G.tag) {
                  case 26:
                    i = G.memoizedState
                  case 5:
                  case 27:
                    var l = G
                    if (i ? Ax(i) : l.stateNode.complete) {
                      ;((le = 0), (fn = null))
                      var s = l.sibling
                      if (s !== null) G = s
                      else {
                        var c = l.return
                        c !== null ? ((G = c), pf(c)) : (G = null)
                      }
                      break t
                    }
                }
                ;((le = 0), (fn = null), Bi(e, t, a, 5))
                break
              case 6:
                ;((le = 0), (fn = null), Bi(e, t, a, 6))
                break
              case 8:
                ;(tg(), (je = 6))
                break e
              default:
                throw Error(A(462))
            }
          }
          hM()
          break
        } catch (u) {
          nx(e, u)
        }
      while (!0)
      return (
        (Kr = Pa = null),
        (H.H = r),
        (H.A = o),
        (oe = n),
        G !== null ? 0 : ((ye = null), (Q = 0), of(), je)
      )
    }
    function hM() {
      for (; G !== null && !BA(); ) ix(G)
    }
    function ix(e) {
      var t = DS(e.alternate, e, no)
      ;((e.memoizedProps = e.pendingProps), t === null ? pf(e) : (G = t))
    }
    function Sv(e) {
      var t = e,
        n = t.alternate
      switch (t.tag) {
        case 15:
        case 0:
          t = dv(n, t, t.pendingProps, t.type, void 0, Q)
          break
        case 11:
          t = dv(n, t, t.pendingProps, t.type.render, t.ref, Q)
          break
        case 5:
          $h(t)
        default:
          ;(LS(n, t), (t = G = Lb(t, no)), (t = DS(n, t, no)))
      }
      ;((e.memoizedProps = e.pendingProps), t === null ? pf(e) : (G = t))
    }
    function Bi(e, t, n, r) {
      ;((Kr = Pa = null), $h(t), (ki = null), (_s = 0))
      var o = t.return
      try {
        if (rM(e, o, t, n, Q)) {
          ;((je = 1), ju(e, Un(n, e.current)), (G = null))
          return
        }
      } catch (a) {
        if (o !== null) throw ((G = o), a)
        ;((je = 1), ju(e, Un(n, e.current)), (G = null))
        return
      }
      t.flags & 32768
        ? (W || r === 1
            ? (e = !0)
            : ll || (Q & 536870912) !== 0
              ? (e = !1)
              : ((Ho = e = !0),
                (r === 2 || r === 9 || r === 3 || r === 6) &&
                  ((r = Sn.current),
                  r !== null && r.tag === 13 && (r.flags |= 16384))),
          lx(t, e))
        : pf(t)
    }
    function pf(e) {
      var t = e
      do {
        if ((t.flags & 32768) !== 0) {
          lx(t, Ho)
          return
        }
        e = t.return
        var n = iM(t.alternate, t, no)
        if (n !== null) {
          G = n
          return
        }
        if (((t = t.sibling), t !== null)) {
          G = t
          return
        }
        G = t = e
      } while (t !== null)
      je === 0 && (je = 5)
    }
    function lx(e, t) {
      do {
        var n = lM(e.alternate, e)
        if (n !== null) {
          ;((n.flags &= 32767), (G = n))
          return
        }
        if (
          ((n = e.return),
          n !== null &&
            ((n.flags |= 32768), (n.subtreeFlags = 0), (n.deletions = null)),
          !t && ((e = e.sibling), e !== null))
        ) {
          G = e
          return
        }
        G = e = n
      } while (e !== null)
      ;((je = 6), (G = null))
    }
    function xv(e, t, n, r, o, a, i, l, s) {
      e.cancelPendingCommit = null
      do hf()
      while (it !== 0)
      if ((oe & 6) !== 0) throw Error(A(327))
      if (t !== null) {
        if (t === e.current) throw Error(A(177))
        if (
          ((a = t.lanes | t.childLanes),
          (a |= Ah),
          KA(e, n, a, i, l, s),
          e === ye && ((G = ye = null), (Q = 0)),
          (Ji = t),
          (ko = e),
          (Wr = n),
          (eh = a),
          (th = o),
          (JS = r),
          (t.subtreeFlags & 10256) !== 0 || (t.flags & 10256) !== 0
            ? ((e.callbackNode = null),
              (e.callbackPriority = 0),
              bM(Mu, function () {
                return (mx(), null)
              }))
            : ((e.callbackNode = null), (e.callbackPriority = 0)),
          (r = (t.flags & 13878) !== 0),
          (t.subtreeFlags & 13878) !== 0 || r)
        ) {
          ;((r = H.T),
            (H.T = null),
            (o = ae.p),
            (ae.p = 2),
            (i = oe),
            (oe |= 4))
          try {
            sM(e, t, n)
          } finally {
            ;((oe = i), (ae.p = o), (H.T = r))
          }
        }
        ;((it = 1), sx(), cx(), ux())
      }
    }
    function sx() {
      if (it === 1) {
        it = 0
        var e = ko,
          t = Ji,
          n = (t.flags & 13878) !== 0
        if ((t.subtreeFlags & 13878) !== 0 || n) {
          ;((n = H.T), (H.T = null))
          var r = ae.p
          ae.p = 2
          var o = oe
          oe |= 4
          try {
            XS(t, e)
            var a = ih,
              i = Ab(e.containerInfo),
              l = a.focusedElem,
              s = a.selectionRange
            if (
              i !== l &&
              l &&
              l.ownerDocument &&
              Tb(l.ownerDocument.documentElement, l)
            ) {
              if (s !== null && Th(l)) {
                var c = s.start,
                  u = s.end
                if ((u === void 0 && (u = c), 'selectionStart' in l))
                  ((l.selectionStart = c),
                    (l.selectionEnd = Math.min(u, l.value.length)))
                else {
                  var m = l.ownerDocument || document,
                    f = (m && m.defaultView) || window
                  if (f.getSelection) {
                    var d = f.getSelection(),
                      b = l.textContent.length,
                      v = Math.min(s.start, b),
                      x = s.end === void 0 ? v : Math.min(s.end, b)
                    !d.extend && v > x && ((i = x), (x = v), (v = i))
                    var p = k1(l, v),
                      h = k1(l, x)
                    if (
                      p &&
                      h &&
                      (d.rangeCount !== 1 ||
                        d.anchorNode !== p.node ||
                        d.anchorOffset !== p.offset ||
                        d.focusNode !== h.node ||
                        d.focusOffset !== h.offset)
                    ) {
                      var g = m.createRange()
                      ;(g.setStart(p.node, p.offset),
                        d.removeAllRanges(),
                        v > x
                          ? (d.addRange(g), d.extend(h.node, h.offset))
                          : (g.setEnd(h.node, h.offset), d.addRange(g)))
                    }
                  }
                }
              }
              for (m = [], d = l; (d = d.parentNode); )
                d.nodeType === 1 &&
                  m.push({ element: d, left: d.scrollLeft, top: d.scrollTop })
              for (
                typeof l.focus == 'function' && l.focus(), l = 0;
                l < m.length;
                l++
              ) {
                var y = m[l]
                ;((y.element.scrollLeft = y.left),
                  (y.element.scrollTop = y.top))
              }
            }
            ;((Iu = !!ah), (ih = ah = null))
          } finally {
            ;((oe = o), (ae.p = r), (H.T = n))
          }
        }
        ;((e.current = t), (it = 2))
      }
    }
    function cx() {
      if (it === 2) {
        it = 0
        var e = ko,
          t = Ji,
          n = (t.flags & 8772) !== 0
        if ((t.subtreeFlags & 8772) !== 0 || n) {
          ;((n = H.T), (H.T = null))
          var r = ae.p
          ae.p = 2
          var o = oe
          oe |= 4
          try {
            $S(e, t.alternate, t)
          } finally {
            ;((oe = o), (ae.p = r), (H.T = n))
          }
        }
        it = 3
      }
    }
    function ux() {
      if (it === 4 || it === 3) {
        ;((it = 0), jA())
        var e = ko,
          t = Ji,
          n = Wr,
          r = JS
        ;(t.subtreeFlags & 10256) !== 0 || (t.flags & 10256) !== 0
          ? (it = 5)
          : ((it = 0), (Ji = ko = null), fx(e, e.pendingLanes))
        var o = e.pendingLanes
        if (
          (o === 0 && (qo = null),
          vh(n),
          (t = t.stateNode),
          gn && typeof gn.onCommitFiberRoot == 'function')
        )
          try {
            gn.onCommitFiberRoot(Bs, t, void 0, (t.current.flags & 128) === 128)
          } catch {}
        if (r !== null) {
          ;((t = H.T), (o = ae.p), (ae.p = 2), (H.T = null))
          try {
            for (var a = e.onRecoverableError, i = 0; i < r.length; i++) {
              var l = r[i]
              a(l.value, { componentStack: l.stack })
            }
          } finally {
            ;((H.T = t), (ae.p = o))
          }
        }
        ;((Wr & 3) !== 0 && hf(),
          Rr(e),
          (o = e.pendingLanes),
          (n & 261930) !== 0 && (o & 42) !== 0
            ? e === nh
              ? xs++
              : ((xs = 0), (nh = e))
            : (xs = 0),
          Ys(0, !1))
      }
    }
    function fx(e, t) {
      ;(e.pooledCacheLanes &= t) === 0 &&
        ((t = e.pooledCache), t != null && ((e.pooledCache = null), ks(t)))
    }
    function hf() {
      return (sx(), cx(), ux(), mx())
    }
    function mx() {
      if (it !== 5) return !1
      var e = ko,
        t = eh
      eh = 0
      var n = vh(Wr),
        r = H.T,
        o = ae.p
      try {
        ;((ae.p = 32 > n ? 32 : n), (H.T = null), (n = th), (th = null))
        var a = ko,
          i = Wr
        if (((it = 0), (Ji = ko = null), (Wr = 0), (oe & 6) !== 0))
          throw Error(A(331))
        var l = oe
        if (
          ((oe |= 4),
          ZS(a.current),
          GS(a, a.current, i, n),
          (oe = l),
          Ys(0, !1),
          gn && typeof gn.onPostCommitFiberRoot == 'function')
        )
          try {
            gn.onPostCommitFiberRoot(Bs, a)
          } catch {}
        return !0
      } finally {
        ;((ae.p = o), (H.T = r), fx(e, t))
      }
    }
    function Ev(e, t, n) {
      ;((t = Un(n, t)),
        (t = Qp(e.stateNode, t, 2)),
        (e = Po(e, t, 2)),
        e !== null && ($s(e, 2), Rr(e)))
    }
    function se(e, t, n) {
      if (e.tag === 3) Ev(e, e, n)
      else
        for (; t !== null; ) {
          if (t.tag === 3) {
            Ev(t, e, n)
            break
          } else if (t.tag === 1) {
            var r = t.stateNode
            if (
              typeof t.type.getDerivedStateFromError == 'function' ||
              (typeof r.componentDidCatch == 'function' &&
                (qo === null || !qo.has(r)))
            ) {
              ;((e = Un(n, e)),
                (n = OS(2)),
                (r = Po(t, n, 2)),
                r !== null && (MS(n, r, t, e), $s(r, 2), Rr(r)))
              break
            }
          }
          t = t.return
        }
    }
    function dp(e, t, n) {
      var r = e.pingCache
      if (r === null) {
        r = e.pingCache = new fM()
        var o = new Set()
        r.set(t, o)
      } else ((o = r.get(t)), o === void 0 && ((o = new Set()), r.set(t, o)))
      o.has(n) ||
        ((Jh = !0), o.add(n), (e = gM.bind(null, e, t, n)), t.then(e, e))
    }
    function gM(e, t, n) {
      var r = e.pingCache
      ;(r !== null && r.delete(t),
        (e.pingedLanes |= e.suspendedLanes & n),
        (e.warmLanes &= ~n),
        ye === e &&
          (Q & n) === n &&
          (je === 4 || (je === 3 && (Q & 62914560) === Q && 300 > hn() - mf)
            ? (oe & 2) === 0 && el(e, 0)
            : (eg |= n),
          Ii === Q && (Ii = 0)),
        Rr(e))
    }
    function dx(e, t) {
      ;(t === 0 && (t = ob()), (e = $a(e, t)), e !== null && ($s(e, t), Rr(e)))
    }
    function yM(e) {
      var t = e.memoizedState,
        n = 0
      ;(t !== null && (n = t.retryLane), dx(e, n))
    }
    function vM(e, t) {
      var n = 0
      switch (e.tag) {
        case 31:
        case 13:
          var r = e.stateNode,
            o = e.memoizedState
          o !== null && (n = o.retryLane)
          break
        case 19:
          r = e.stateNode
          break
        case 22:
          r = e.stateNode._retryCache
          break
        default:
          throw Error(A(314))
      }
      ;(r !== null && r.delete(t), dx(e, n))
    }
    function bM(e, t) {
      return gh(e, t)
    }
    var Xu = null,
      Ai = null,
      rh = !1,
      Yu = !1,
      pp = !1,
      Uo = 0
    function Rr(e) {
      ;(e !== Ai &&
        e.next === null &&
        (Ai === null ? (Xu = Ai = e) : (Ai = Ai.next = e)),
        (Yu = !0),
        rh || ((rh = !0), xM()))
    }
    function Ys(e, t) {
      if (!pp && Yu) {
        pp = !0
        do
          for (var n = !1, r = Xu; r !== null; ) {
            if (!t)
              if (e !== 0) {
                var o = r.pendingLanes
                if (o === 0) var a = 0
                else {
                  var i = r.suspendedLanes,
                    l = r.pingedLanes
                  ;((a = (1 << (31 - yn(42 | e) + 1)) - 1),
                    (a &= o & ~(i & ~l)),
                    (a = a & 201326741 ? (a & 201326741) | 1 : a ? a | 2 : 0))
                }
                a !== 0 && ((n = !0), Cv(r, a))
              } else
                ((a = Q),
                  (a = ef(
                    r,
                    r === ye ? a : 0,
                    r.cancelPendingCommit !== null || r.timeoutHandle !== -1
                  )),
                  (a & 3) === 0 || js(r, a) || ((n = !0), Cv(r, a)))
            r = r.next
          }
        while (n)
        pp = !1
      }
    }
    function SM() {
      px()
    }
    function px() {
      Yu = rh = !1
      var e = 0
      Uo !== 0 && _M() && (e = Uo)
      for (var t = hn(), n = null, r = Xu; r !== null; ) {
        var o = r.next,
          a = hx(r, t)
        ;(a === 0
          ? ((r.next = null),
            n === null ? (Xu = o) : (n.next = o),
            o === null && (Ai = n))
          : ((n = r), (e !== 0 || (a & 3) !== 0) && (Yu = !0)),
          (r = o))
      }
      ;((it !== 0 && it !== 5) || Ys(e, !1), Uo !== 0 && (Uo = 0))
    }
    function hx(e, t) {
      for (
        var n = e.suspendedLanes,
          r = e.pingedLanes,
          o = e.expirationTimes,
          a = e.pendingLanes & -62914561;
        0 < a;
      ) {
        var i = 31 - yn(a),
          l = 1 << i,
          s = o[i]
        ;(s === -1
          ? ((l & n) === 0 || (l & r) !== 0) && (o[i] = GA(l, t))
          : s <= t && (e.expiredLanes |= l),
          (a &= ~l))
      }
      if (
        ((t = ye),
        (n = Q),
        (n = ef(
          e,
          e === t ? n : 0,
          e.cancelPendingCommit !== null || e.timeoutHandle !== -1
        )),
        (r = e.callbackNode),
        n === 0 ||
          (e === t && (le === 2 || le === 9)) ||
          e.cancelPendingCommit !== null)
      )
        return (
          r !== null && r !== null && kd(r),
          (e.callbackNode = null),
          (e.callbackPriority = 0)
        )
      if ((n & 3) === 0 || js(e, n)) {
        if (((t = n & -n), t === e.callbackPriority)) return t
        switch ((r !== null && kd(r), vh(n))) {
          case 2:
          case 8:
            n = nb
            break
          case 32:
            n = Mu
            break
          case 268435456:
            n = rb
            break
          default:
            n = Mu
        }
        return (
          (r = gx.bind(null, e)),
          (n = gh(n, r)),
          (e.callbackPriority = t),
          (e.callbackNode = n),
          t
        )
      }
      return (
        r !== null && r !== null && kd(r),
        (e.callbackPriority = 2),
        (e.callbackNode = null),
        2
      )
    }
    function gx(e, t) {
      if (it !== 0 && it !== 5)
        return ((e.callbackNode = null), (e.callbackPriority = 0), null)
      var n = e.callbackNode
      if (hf() && e.callbackNode !== n) return null
      var r = Q
      return (
        (r = ef(
          e,
          e === ye ? r : 0,
          e.cancelPendingCommit !== null || e.timeoutHandle !== -1
        )),
        r === 0
          ? null
          : (tx(e, r, t),
            hx(e, hn()),
            e.callbackNode != null && e.callbackNode === n
              ? gx.bind(null, e)
              : null)
      )
    }
    function Cv(e, t) {
      if (hf()) return null
      tx(e, t, !0)
    }
    function xM() {
      NM(function () {
        ;(oe & 6) !== 0 ? gh(tb, SM) : px()
      })
    }
    function ng() {
      if (Uo === 0) {
        var e = Qi
        ;(e === 0 && ((e = Gc), (Gc <<= 1), (Gc & 261888) === 0 && (Gc = 256)),
          (Uo = e))
      }
      return Uo
    }
    function Rv(e) {
      return e == null || typeof e == 'symbol' || typeof e == 'boolean'
        ? null
        : typeof e == 'function'
          ? e
          : fu('' + e)
    }
    function Tv(e, t) {
      var n = t.ownerDocument.createElement('input')
      return (
        (n.name = t.name),
        (n.value = t.value),
        e.id && n.setAttribute('form', e.id),
        t.parentNode.insertBefore(n, t),
        (e = new FormData(e)),
        n.parentNode.removeChild(n),
        e
      )
    }
    function EM(e, t, n, r, o) {
      if (t === 'submit' && n && n.stateNode === o) {
        var a = Rv((o[Jt] || null).action),
          i = r.submitter
        i &&
          ((t = (t = i[Jt] || null)
            ? Rv(t.formAction)
            : i.getAttribute('formAction')),
          t !== null && ((a = t), (i = null)))
        var l = new tf('action', 'action', null, r, o)
        e.push({
          event: l,
          listeners: [
            {
              instance: null,
              listener: function () {
                if (r.defaultPrevented) {
                  if (Uo !== 0) {
                    var s = i ? Tv(o, i) : new FormData(o)
                    Gp(
                      n,
                      { pending: !0, data: s, method: o.method, action: a },
                      null,
                      s
                    )
                  }
                } else
                  typeof a == 'function' &&
                    (l.preventDefault(),
                    (s = i ? Tv(o, i) : new FormData(o)),
                    Gp(
                      n,
                      { pending: !0, data: s, method: o.method, action: a },
                      a,
                      s
                    ))
              },
              currentTarget: o
            }
          ]
        })
      }
    }
    for (au = 0; au < Hp.length; au++)
      ((iu = Hp[au]),
        (Av = iu.toLowerCase()),
        (Ov = iu[0].toUpperCase() + iu.slice(1)),
        nr(Av, 'on' + Ov))
    var iu, Av, Ov, au
    nr(Mb, 'onAnimationEnd')
    nr(_b, 'onAnimationIteration')
    nr(wb, 'onAnimationStart')
    nr('dblclick', 'onDoubleClick')
    nr('focusin', 'onFocus')
    nr('focusout', 'onBlur')
    nr($O, 'onTransitionRun')
    nr(PO, 'onTransitionStart')
    nr(qO, 'onTransitionCancel')
    nr(Nb, 'onTransitionEnd')
    Gi('onMouseEnter', ['mouseout', 'mouseover'])
    Gi('onMouseLeave', ['mouseout', 'mouseover'])
    Gi('onPointerEnter', ['pointerout', 'pointerover'])
    Gi('onPointerLeave', ['pointerout', 'pointerover'])
    Ua(
      'onChange',
      'change click focusin focusout input keydown keyup selectionchange'.split(
        ' '
      )
    )
    Ua(
      'onSelect',
      'focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange'.split(
        ' '
      )
    )
    Ua('onBeforeInput', ['compositionend', 'keypress', 'textInput', 'paste'])
    Ua(
      'onCompositionEnd',
      'compositionend focusout keydown keypress keyup mousedown'.split(' ')
    )
    Ua(
      'onCompositionStart',
      'compositionstart focusout keydown keypress keyup mousedown'.split(' ')
    )
    Ua(
      'onCompositionUpdate',
      'compositionupdate focusout keydown keypress keyup mousedown'.split(' ')
    )
    var zs =
        'abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange resize seeked seeking stalled suspend timeupdate volumechange waiting'.split(
          ' '
        ),
      CM = new Set(
        'beforetoggle cancel close invalid load scroll scrollend toggle'
          .split(' ')
          .concat(zs)
      )
    function yx(e, t) {
      t = (t & 4) !== 0
      for (var n = 0; n < e.length; n++) {
        var r = e[n],
          o = r.event
        r = r.listeners
        e: {
          var a = void 0
          if (t)
            for (var i = r.length - 1; 0 <= i; i--) {
              var l = r[i],
                s = l.instance,
                c = l.currentTarget
              if (((l = l.listener), s !== a && o.isPropagationStopped()))
                break e
              ;((a = l), (o.currentTarget = c))
              try {
                a(o)
              } catch (u) {
                wu(u)
              }
              ;((o.currentTarget = null), (a = s))
            }
          else
            for (i = 0; i < r.length; i++) {
              if (
                ((l = r[i]),
                (s = l.instance),
                (c = l.currentTarget),
                (l = l.listener),
                s !== a && o.isPropagationStopped())
              )
                break e
              ;((a = l), (o.currentTarget = c))
              try {
                a(o)
              } catch (u) {
                wu(u)
              }
              ;((o.currentTarget = null), (a = s))
            }
        }
      }
    }
    function Y(e, t) {
      var n = t[Op]
      n === void 0 && (n = t[Op] = new Set())
      var r = e + '__bubble'
      n.has(r) || (vx(t, e, 2, !1), n.add(r))
    }
    function hp(e, t, n) {
      var r = 0
      ;(t && (r |= 4), vx(n, e, r, t))
    }
    var lu = '_reactListening' + Math.random().toString(36).slice(2)
    function rg(e) {
      if (!e[lu]) {
        ;((e[lu] = !0),
          cb.forEach(function (n) {
            n !== 'selectionchange' && (CM.has(n) || hp(n, !1, e), hp(n, !0, e))
          }))
        var t = e.nodeType === 9 ? e : e.ownerDocument
        t === null || t[lu] || ((t[lu] = !0), hp('selectionchange', !1, t))
      }
    }
    function vx(e, t, n, r) {
      switch (Nx(t)) {
        case 2:
          var o = WM
          break
        case 8:
          o = IM
          break
        default:
          o = lg
      }
      ;((n = o.bind(null, t, n, e)),
        (o = void 0),
        !zp ||
          (t !== 'touchstart' && t !== 'touchmove' && t !== 'wheel') ||
          (o = !0),
        r
          ? o !== void 0
            ? e.addEventListener(t, n, { capture: !0, passive: o })
            : e.addEventListener(t, n, !0)
          : o !== void 0
            ? e.addEventListener(t, n, { passive: o })
            : e.addEventListener(t, n, !1))
    }
    function gp(e, t, n, r, o) {
      var a = r
      if ((t & 1) === 0 && (t & 2) === 0 && r !== null)
        e: for (;;) {
          if (r === null) return
          var i = r.tag
          if (i === 3 || i === 4) {
            var l = r.stateNode.containerInfo
            if (l === o) break
            if (i === 4)
              for (i = r.return; i !== null; ) {
                var s = i.tag
                if ((s === 3 || s === 4) && i.stateNode.containerInfo === o)
                  return
                i = i.return
              }
            for (; l !== null; ) {
              if (((i = _i(l)), i === null)) return
              if (((s = i.tag), s === 5 || s === 6 || s === 26 || s === 27)) {
                r = a = i
                continue e
              }
              l = l.parentNode
            }
          }
          r = r.return
        }
      yb(function () {
        var c = a,
          u = xh(n),
          m = []
        e: {
          var f = zb.get(e)
          if (f !== void 0) {
            var d = tf,
              b = e
            switch (e) {
              case 'keypress':
                if (du(n) === 0) break e
              case 'keydown':
              case 'keyup':
                d = vO
                break
              case 'focusin':
                ;((b = 'focus'), (d = Kd))
                break
              case 'focusout':
                ;((b = 'blur'), (d = Kd))
                break
              case 'beforeblur':
              case 'afterblur':
                d = Kd
                break
              case 'click':
                if (n.button === 2) break e
              case 'auxclick':
              case 'dblclick':
              case 'mousedown':
              case 'mousemove':
              case 'mouseup':
              case 'mouseout':
              case 'mouseover':
              case 'contextmenu':
                d = L1
                break
              case 'drag':
              case 'dragend':
              case 'dragenter':
              case 'dragexit':
              case 'dragleave':
              case 'dragover':
              case 'dragstart':
              case 'drop':
                d = iO
                break
              case 'touchcancel':
              case 'touchend':
              case 'touchmove':
              case 'touchstart':
                d = xO
                break
              case Mb:
              case _b:
              case wb:
                d = cO
                break
              case Nb:
                d = CO
                break
              case 'scroll':
              case 'scrollend':
                d = oO
                break
              case 'wheel':
                d = TO
                break
              case 'copy':
              case 'cut':
              case 'paste':
                d = fO
                break
              case 'gotpointercapture':
              case 'lostpointercapture':
              case 'pointercancel':
              case 'pointerdown':
              case 'pointermove':
              case 'pointerout':
              case 'pointerover':
              case 'pointerup':
                d = V1
                break
              case 'toggle':
              case 'beforetoggle':
                d = OO
            }
            var v = (t & 4) !== 0,
              x = !v && (e === 'scroll' || e === 'scrollend'),
              p = v ? (f !== null ? f + 'Capture' : null) : f
            v = []
            for (var h = c, g; h !== null; ) {
              var y = h
              if (
                ((g = y.stateNode),
                (y = y.tag),
                (y !== 5 && y !== 26 && y !== 27) ||
                  g === null ||
                  p === null ||
                  ((y = Rs(h, p)), y != null && v.push(Ds(h, y, g))),
                x)
              )
                break
              h = h.return
            }
            0 < v.length &&
              ((f = new d(f, b, null, n, u)),
              m.push({ event: f, listeners: v }))
          }
        }
        if ((t & 7) === 0) {
          e: {
            if (
              ((f = e === 'mouseover' || e === 'pointerover'),
              (d = e === 'mouseout' || e === 'pointerout'),
              f &&
                n !== Np &&
                (b = n.relatedTarget || n.fromElement) &&
                (_i(b) || b[rl]))
            )
              break e
            if (
              (d || f) &&
              ((f =
                u.window === u
                  ? u
                  : (f = u.ownerDocument)
                    ? f.defaultView || f.parentWindow
                    : window),
              d
                ? ((b = n.relatedTarget || n.toElement),
                  (d = c),
                  (b = b ? _i(b) : null),
                  b !== null &&
                    ((x = Us(b)),
                    (v = b.tag),
                    b !== x || (v !== 5 && v !== 27 && v !== 6)) &&
                    (b = null))
                : ((d = null), (b = c)),
              d !== b)
            ) {
              if (
                ((v = L1),
                (y = 'onMouseLeave'),
                (p = 'onMouseEnter'),
                (h = 'mouse'),
                (e === 'pointerout' || e === 'pointerover') &&
                  ((v = V1),
                  (y = 'onPointerLeave'),
                  (p = 'onPointerEnter'),
                  (h = 'pointer')),
                (x = d == null ? f : ls(d)),
                (g = b == null ? f : ls(b)),
                (f = new v(y, h + 'leave', d, n, u)),
                (f.target = x),
                (f.relatedTarget = g),
                (y = null),
                _i(u) === c &&
                  ((v = new v(p, h + 'enter', b, n, u)),
                  (v.target = g),
                  (v.relatedTarget = x),
                  (y = v)),
                (x = y),
                d && b)
              )
                t: {
                  for (v = RM, p = d, h = b, g = 0, y = p; y; y = v(y)) g++
                  y = 0
                  for (var S = h; S; S = v(S)) y++
                  for (; 0 < g - y; ) ((p = v(p)), g--)
                  for (; 0 < y - g; ) ((h = v(h)), y--)
                  for (; g--; ) {
                    if (p === h || (h !== null && p === h.alternate)) {
                      v = p
                      break t
                    }
                    ;((p = v(p)), (h = v(h)))
                  }
                  v = null
                }
              else v = null
              ;(d !== null && Mv(m, f, d, v, !1),
                b !== null && x !== null && Mv(m, x, b, v, !0))
            }
          }
          e: {
            if (
              ((f = c ? ls(c) : window),
              (d = f.nodeName && f.nodeName.toLowerCase()),
              d === 'select' || (d === 'input' && f.type === 'file'))
            )
              var R = $1
            else if (j1(f))
              if (Cb) R = UO
              else {
                R = HO
                var E = LO
              }
            else
              ((d = f.nodeName),
                !d ||
                d.toLowerCase() !== 'input' ||
                (f.type !== 'checkbox' && f.type !== 'radio')
                  ? c && Sh(c.elementType) && (R = $1)
                  : (R = VO))
            if (R && (R = R(e, c))) {
              Eb(m, R, n, u)
              break e
            }
            ;(E && E(e, f, c),
              e === 'focusout' &&
                c &&
                f.type === 'number' &&
                c.memoizedProps.value != null &&
                wp(f, 'number', f.value))
          }
          switch (((E = c ? ls(c) : window), e)) {
            case 'focusin':
              ;(j1(E) || E.contentEditable === 'true') &&
                ((zi = E), (Dp = c), (ms = null))
              break
            case 'focusout':
              ms = Dp = zi = null
              break
            case 'mousedown':
              Lp = !0
              break
            case 'contextmenu':
            case 'mouseup':
            case 'dragend':
              ;((Lp = !1), F1(m, n, u))
              break
            case 'selectionchange':
              if (jO) break
            case 'keydown':
            case 'keyup':
              F1(m, n, u)
          }
          var C
          if (Rh)
            e: {
              switch (e) {
                case 'compositionstart':
                  var M = 'onCompositionStart'
                  break e
                case 'compositionend':
                  M = 'onCompositionEnd'
                  break e
                case 'compositionupdate':
                  M = 'onCompositionUpdate'
                  break e
              }
              M = void 0
            }
          else
            Ni
              ? Sb(e, n) && (M = 'onCompositionEnd')
              : e === 'keydown' &&
                n.keyCode === 229 &&
                (M = 'onCompositionStart')
          ;(M &&
            (bb &&
              n.locale !== 'ko' &&
              (Ni || M !== 'onCompositionStart'
                ? M === 'onCompositionEnd' && Ni && (C = vb())
                : ((Lo = u),
                  (Eh = 'value' in Lo ? Lo.value : Lo.textContent),
                  (Ni = !0))),
            (E = Gu(c, M)),
            0 < E.length &&
              ((M = new H1(M, e, null, n, u)),
              m.push({ event: M, listeners: E }),
              C ? (M.data = C) : ((C = xb(n)), C !== null && (M.data = C)))),
            (C = _O ? wO(e, n) : NO(e, n)) &&
              ((M = Gu(c, 'onBeforeInput')),
              0 < M.length &&
                ((E = new H1('onBeforeInput', 'beforeinput', null, n, u)),
                m.push({ event: E, listeners: M }),
                (E.data = C))),
            EM(m, e, c, n, u))
        }
        yx(m, t)
      })
    }
    function Ds(e, t, n) {
      return { instance: e, listener: t, currentTarget: n }
    }
    function Gu(e, t) {
      for (var n = t + 'Capture', r = []; e !== null; ) {
        var o = e,
          a = o.stateNode
        if (
          ((o = o.tag),
          (o !== 5 && o !== 26 && o !== 27) ||
            a === null ||
            ((o = Rs(e, n)),
            o != null && r.unshift(Ds(e, o, a)),
            (o = Rs(e, t)),
            o != null && r.push(Ds(e, o, a))),
          e.tag === 3)
        )
          return r
        e = e.return
      }
      return []
    }
    function RM(e) {
      if (e === null) return null
      do e = e.return
      while (e && e.tag !== 5 && e.tag !== 27)
      return e || null
    }
    function Mv(e, t, n, r, o) {
      for (var a = t._reactName, i = []; n !== null && n !== r; ) {
        var l = n,
          s = l.alternate,
          c = l.stateNode
        if (((l = l.tag), s !== null && s === r)) break
        ;((l !== 5 && l !== 26 && l !== 27) ||
          c === null ||
          ((s = c),
          o
            ? ((c = Rs(n, a)), c != null && i.unshift(Ds(n, c, s)))
            : o || ((c = Rs(n, a)), c != null && i.push(Ds(n, c, s)))),
          (n = n.return))
      }
      i.length !== 0 && e.push({ event: t, listeners: i })
    }
    var TM = /\r\n?/g,
      AM = /\u0000|\uFFFD/g
    function _v(e) {
      return (typeof e == 'string' ? e : '' + e)
        .replace(
          TM,
          `
`
        )
        .replace(AM, '')
    }
    function bx(e, t) {
      return ((t = _v(t)), _v(e) === t)
    }
    function ue(e, t, n, r, o, a) {
      switch (n) {
        case 'children':
          typeof r == 'string'
            ? t === 'body' || (t === 'textarea' && r === '') || Ki(e, r)
            : (typeof r == 'number' || typeof r == 'bigint') &&
              t !== 'body' &&
              Ki(e, '' + r)
          break
        case 'className':
          Zc(e, 'class', r)
          break
        case 'tabIndex':
          Zc(e, 'tabindex', r)
          break
        case 'dir':
        case 'role':
        case 'viewBox':
        case 'width':
        case 'height':
          Zc(e, n, r)
          break
        case 'style':
          gb(e, r, a)
          break
        case 'data':
          if (t !== 'object') {
            Zc(e, 'data', r)
            break
          }
        case 'src':
        case 'href':
          if (r === '' && (t !== 'a' || n !== 'href')) {
            e.removeAttribute(n)
            break
          }
          if (
            r == null ||
            typeof r == 'function' ||
            typeof r == 'symbol' ||
            typeof r == 'boolean'
          ) {
            e.removeAttribute(n)
            break
          }
          ;((r = fu('' + r)), e.setAttribute(n, r))
          break
        case 'action':
        case 'formAction':
          if (typeof r == 'function') {
            e.setAttribute(
              n,
              "javascript:throw new Error('A React form was unexpectedly submitted. If you called form.submit() manually, consider using form.requestSubmit() instead. If you\\'re trying to use event.stopPropagation() in a submit event handler, consider also calling event.preventDefault().')"
            )
            break
          } else
            typeof a == 'function' &&
              (n === 'formAction'
                ? (t !== 'input' && ue(e, t, 'name', o.name, o, null),
                  ue(e, t, 'formEncType', o.formEncType, o, null),
                  ue(e, t, 'formMethod', o.formMethod, o, null),
                  ue(e, t, 'formTarget', o.formTarget, o, null))
                : (ue(e, t, 'encType', o.encType, o, null),
                  ue(e, t, 'method', o.method, o, null),
                  ue(e, t, 'target', o.target, o, null)))
          if (r == null || typeof r == 'symbol' || typeof r == 'boolean') {
            e.removeAttribute(n)
            break
          }
          ;((r = fu('' + r)), e.setAttribute(n, r))
          break
        case 'onClick':
          r != null && (e.onclick = Gr)
          break
        case 'onScroll':
          r != null && Y('scroll', e)
          break
        case 'onScrollEnd':
          r != null && Y('scrollend', e)
          break
        case 'dangerouslySetInnerHTML':
          if (r != null) {
            if (typeof r != 'object' || !('__html' in r)) throw Error(A(61))
            if (((n = r.__html), n != null)) {
              if (o.children != null) throw Error(A(60))
              e.innerHTML = n
            }
          }
          break
        case 'multiple':
          e.multiple = r && typeof r != 'function' && typeof r != 'symbol'
          break
        case 'muted':
          e.muted = r && typeof r != 'function' && typeof r != 'symbol'
          break
        case 'suppressContentEditableWarning':
        case 'suppressHydrationWarning':
        case 'defaultValue':
        case 'defaultChecked':
        case 'innerHTML':
        case 'ref':
          break
        case 'autoFocus':
          break
        case 'xlinkHref':
          if (
            r == null ||
            typeof r == 'function' ||
            typeof r == 'boolean' ||
            typeof r == 'symbol'
          ) {
            e.removeAttribute('xlink:href')
            break
          }
          ;((n = fu('' + r)),
            e.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', n))
          break
        case 'contentEditable':
        case 'spellCheck':
        case 'draggable':
        case 'value':
        case 'autoReverse':
        case 'externalResourcesRequired':
        case 'focusable':
        case 'preserveAlpha':
          r != null && typeof r != 'function' && typeof r != 'symbol'
            ? e.setAttribute(n, '' + r)
            : e.removeAttribute(n)
          break
        case 'inert':
        case 'allowFullScreen':
        case 'async':
        case 'autoPlay':
        case 'controls':
        case 'default':
        case 'defer':
        case 'disabled':
        case 'disablePictureInPicture':
        case 'disableRemotePlayback':
        case 'formNoValidate':
        case 'hidden':
        case 'loop':
        case 'noModule':
        case 'noValidate':
        case 'open':
        case 'playsInline':
        case 'readOnly':
        case 'required':
        case 'reversed':
        case 'scoped':
        case 'seamless':
        case 'itemScope':
          r && typeof r != 'function' && typeof r != 'symbol'
            ? e.setAttribute(n, '')
            : e.removeAttribute(n)
          break
        case 'capture':
        case 'download':
          r === !0
            ? e.setAttribute(n, '')
            : r !== !1 &&
                r != null &&
                typeof r != 'function' &&
                typeof r != 'symbol'
              ? e.setAttribute(n, r)
              : e.removeAttribute(n)
          break
        case 'cols':
        case 'rows':
        case 'size':
        case 'span':
          r != null &&
          typeof r != 'function' &&
          typeof r != 'symbol' &&
          !isNaN(r) &&
          1 <= r
            ? e.setAttribute(n, r)
            : e.removeAttribute(n)
          break
        case 'rowSpan':
        case 'start':
          r == null ||
          typeof r == 'function' ||
          typeof r == 'symbol' ||
          isNaN(r)
            ? e.removeAttribute(n)
            : e.setAttribute(n, r)
          break
        case 'popover':
          ;(Y('beforetoggle', e), Y('toggle', e), uu(e, 'popover', r))
          break
        case 'xlinkActuate':
          jr(e, 'http://www.w3.org/1999/xlink', 'xlink:actuate', r)
          break
        case 'xlinkArcrole':
          jr(e, 'http://www.w3.org/1999/xlink', 'xlink:arcrole', r)
          break
        case 'xlinkRole':
          jr(e, 'http://www.w3.org/1999/xlink', 'xlink:role', r)
          break
        case 'xlinkShow':
          jr(e, 'http://www.w3.org/1999/xlink', 'xlink:show', r)
          break
        case 'xlinkTitle':
          jr(e, 'http://www.w3.org/1999/xlink', 'xlink:title', r)
          break
        case 'xlinkType':
          jr(e, 'http://www.w3.org/1999/xlink', 'xlink:type', r)
          break
        case 'xmlBase':
          jr(e, 'http://www.w3.org/XML/1998/namespace', 'xml:base', r)
          break
        case 'xmlLang':
          jr(e, 'http://www.w3.org/XML/1998/namespace', 'xml:lang', r)
          break
        case 'xmlSpace':
          jr(e, 'http://www.w3.org/XML/1998/namespace', 'xml:space', r)
          break
        case 'is':
          uu(e, 'is', r)
          break
        case 'innerText':
        case 'textContent':
          break
        default:
          ;(!(2 < n.length) ||
            (n[0] !== 'o' && n[0] !== 'O') ||
            (n[1] !== 'n' && n[1] !== 'N')) &&
            ((n = nO.get(n) || n), uu(e, n, r))
      }
    }
    function oh(e, t, n, r, o, a) {
      switch (n) {
        case 'style':
          gb(e, r, a)
          break
        case 'dangerouslySetInnerHTML':
          if (r != null) {
            if (typeof r != 'object' || !('__html' in r)) throw Error(A(61))
            if (((n = r.__html), n != null)) {
              if (o.children != null) throw Error(A(60))
              e.innerHTML = n
            }
          }
          break
        case 'children':
          typeof r == 'string'
            ? Ki(e, r)
            : (typeof r == 'number' || typeof r == 'bigint') && Ki(e, '' + r)
          break
        case 'onScroll':
          r != null && Y('scroll', e)
          break
        case 'onScrollEnd':
          r != null && Y('scrollend', e)
          break
        case 'onClick':
          r != null && (e.onclick = Gr)
          break
        case 'suppressContentEditableWarning':
        case 'suppressHydrationWarning':
        case 'innerHTML':
        case 'ref':
          break
        case 'innerText':
        case 'textContent':
          break
        default:
          if (!ub.hasOwnProperty(n))
            e: {
              if (
                n[0] === 'o' &&
                n[1] === 'n' &&
                ((o = n.endsWith('Capture')),
                (t = n.slice(2, o ? n.length - 7 : void 0)),
                (a = e[Jt] || null),
                (a = a != null ? a[n] : null),
                typeof a == 'function' && e.removeEventListener(t, a, o),
                typeof r == 'function')
              ) {
                ;(typeof a != 'function' &&
                  a !== null &&
                  (n in e
                    ? (e[n] = null)
                    : e.hasAttribute(n) && e.removeAttribute(n)),
                  e.addEventListener(t, r, o))
                break e
              }
              n in e
                ? (e[n] = r)
                : r === !0
                  ? e.setAttribute(n, '')
                  : uu(e, n, r)
            }
      }
    }
    function _t(e, t, n) {
      switch (t) {
        case 'div':
        case 'span':
        case 'svg':
        case 'path':
        case 'a':
        case 'g':
        case 'p':
        case 'li':
          break
        case 'img':
          ;(Y('error', e), Y('load', e))
          var r = !1,
            o = !1,
            a
          for (a in n)
            if (n.hasOwnProperty(a)) {
              var i = n[a]
              if (i != null)
                switch (a) {
                  case 'src':
                    r = !0
                    break
                  case 'srcSet':
                    o = !0
                    break
                  case 'children':
                  case 'dangerouslySetInnerHTML':
                    throw Error(A(137, t))
                  default:
                    ue(e, t, a, i, n, null)
                }
            }
          ;(o && ue(e, t, 'srcSet', n.srcSet, n, null),
            r && ue(e, t, 'src', n.src, n, null))
          return
        case 'input':
          Y('invalid', e)
          var l = (a = i = o = null),
            s = null,
            c = null
          for (r in n)
            if (n.hasOwnProperty(r)) {
              var u = n[r]
              if (u != null)
                switch (r) {
                  case 'name':
                    o = u
                    break
                  case 'type':
                    i = u
                    break
                  case 'checked':
                    s = u
                    break
                  case 'defaultChecked':
                    c = u
                    break
                  case 'value':
                    a = u
                    break
                  case 'defaultValue':
                    l = u
                    break
                  case 'children':
                  case 'dangerouslySetInnerHTML':
                    if (u != null) throw Error(A(137, t))
                    break
                  default:
                    ue(e, t, r, u, n, null)
                }
            }
          db(e, a, l, s, c, i, o, !1)
          return
        case 'select':
          ;(Y('invalid', e), (r = i = a = null))
          for (o in n)
            if (n.hasOwnProperty(o) && ((l = n[o]), l != null))
              switch (o) {
                case 'value':
                  a = l
                  break
                case 'defaultValue':
                  i = l
                  break
                case 'multiple':
                  r = l
                default:
                  ue(e, t, o, l, n, null)
              }
          ;((t = a),
            (n = i),
            (e.multiple = !!r),
            t != null ? $i(e, !!r, t, !1) : n != null && $i(e, !!r, n, !0))
          return
        case 'textarea':
          ;(Y('invalid', e), (a = o = r = null))
          for (i in n)
            if (n.hasOwnProperty(i) && ((l = n[i]), l != null))
              switch (i) {
                case 'value':
                  r = l
                  break
                case 'defaultValue':
                  o = l
                  break
                case 'children':
                  a = l
                  break
                case 'dangerouslySetInnerHTML':
                  if (l != null) throw Error(A(91))
                  break
                default:
                  ue(e, t, i, l, n, null)
              }
          hb(e, r, o, a)
          return
        case 'option':
          for (s in n)
            n.hasOwnProperty(s) &&
              ((r = n[s]), r != null) &&
              (s === 'selected'
                ? (e.selected =
                    r && typeof r != 'function' && typeof r != 'symbol')
                : ue(e, t, s, r, n, null))
          return
        case 'dialog':
          ;(Y('beforetoggle', e), Y('toggle', e), Y('cancel', e), Y('close', e))
          break
        case 'iframe':
        case 'object':
          Y('load', e)
          break
        case 'video':
        case 'audio':
          for (r = 0; r < zs.length; r++) Y(zs[r], e)
          break
        case 'image':
          ;(Y('error', e), Y('load', e))
          break
        case 'details':
          Y('toggle', e)
          break
        case 'embed':
        case 'source':
        case 'link':
          ;(Y('error', e), Y('load', e))
        case 'area':
        case 'base':
        case 'br':
        case 'col':
        case 'hr':
        case 'keygen':
        case 'meta':
        case 'param':
        case 'track':
        case 'wbr':
        case 'menuitem':
          for (c in n)
            if (n.hasOwnProperty(c) && ((r = n[c]), r != null))
              switch (c) {
                case 'children':
                case 'dangerouslySetInnerHTML':
                  throw Error(A(137, t))
                default:
                  ue(e, t, c, r, n, null)
              }
          return
        default:
          if (Sh(t)) {
            for (u in n)
              n.hasOwnProperty(u) &&
                ((r = n[u]), r !== void 0 && oh(e, t, u, r, n, void 0))
            return
          }
      }
      for (l in n)
        n.hasOwnProperty(l) &&
          ((r = n[l]), r != null && ue(e, t, l, r, n, null))
    }
    function OM(e, t, n, r) {
      switch (t) {
        case 'div':
        case 'span':
        case 'svg':
        case 'path':
        case 'a':
        case 'g':
        case 'p':
        case 'li':
          break
        case 'input':
          var o = null,
            a = null,
            i = null,
            l = null,
            s = null,
            c = null,
            u = null
          for (d in n) {
            var m = n[d]
            if (n.hasOwnProperty(d) && m != null)
              switch (d) {
                case 'checked':
                  break
                case 'value':
                  break
                case 'defaultValue':
                  s = m
                default:
                  r.hasOwnProperty(d) || ue(e, t, d, null, r, m)
              }
          }
          for (var f in r) {
            var d = r[f]
            if (((m = n[f]), r.hasOwnProperty(f) && (d != null || m != null)))
              switch (f) {
                case 'type':
                  a = d
                  break
                case 'name':
                  o = d
                  break
                case 'checked':
                  c = d
                  break
                case 'defaultChecked':
                  u = d
                  break
                case 'value':
                  i = d
                  break
                case 'defaultValue':
                  l = d
                  break
                case 'children':
                case 'dangerouslySetInnerHTML':
                  if (d != null) throw Error(A(137, t))
                  break
                default:
                  d !== m && ue(e, t, f, d, r, m)
              }
          }
          _p(e, i, l, s, c, u, a, o)
          return
        case 'select':
          d = i = l = f = null
          for (a in n)
            if (((s = n[a]), n.hasOwnProperty(a) && s != null))
              switch (a) {
                case 'value':
                  break
                case 'multiple':
                  d = s
                default:
                  r.hasOwnProperty(a) || ue(e, t, a, null, r, s)
              }
          for (o in r)
            if (
              ((a = r[o]),
              (s = n[o]),
              r.hasOwnProperty(o) && (a != null || s != null))
            )
              switch (o) {
                case 'value':
                  f = a
                  break
                case 'defaultValue':
                  l = a
                  break
                case 'multiple':
                  i = a
                default:
                  a !== s && ue(e, t, o, a, r, s)
              }
          ;((t = l),
            (n = i),
            (r = d),
            f != null
              ? $i(e, !!n, f, !1)
              : !!r != !!n &&
                (t != null ? $i(e, !!n, t, !0) : $i(e, !!n, n ? [] : '', !1)))
          return
        case 'textarea':
          d = f = null
          for (l in n)
            if (
              ((o = n[l]),
              n.hasOwnProperty(l) && o != null && !r.hasOwnProperty(l))
            )
              switch (l) {
                case 'value':
                  break
                case 'children':
                  break
                default:
                  ue(e, t, l, null, r, o)
              }
          for (i in r)
            if (
              ((o = r[i]),
              (a = n[i]),
              r.hasOwnProperty(i) && (o != null || a != null))
            )
              switch (i) {
                case 'value':
                  f = o
                  break
                case 'defaultValue':
                  d = o
                  break
                case 'children':
                  break
                case 'dangerouslySetInnerHTML':
                  if (o != null) throw Error(A(91))
                  break
                default:
                  o !== a && ue(e, t, i, o, r, a)
              }
          pb(e, f, d)
          return
        case 'option':
          for (var b in n)
            ((f = n[b]),
              n.hasOwnProperty(b) &&
                f != null &&
                !r.hasOwnProperty(b) &&
                (b === 'selected'
                  ? (e.selected = !1)
                  : ue(e, t, b, null, r, f)))
          for (s in r)
            ((f = r[s]),
              (d = n[s]),
              r.hasOwnProperty(s) &&
                f !== d &&
                (f != null || d != null) &&
                (s === 'selected'
                  ? (e.selected =
                      f && typeof f != 'function' && typeof f != 'symbol')
                  : ue(e, t, s, f, r, d)))
          return
        case 'img':
        case 'link':
        case 'area':
        case 'base':
        case 'br':
        case 'col':
        case 'embed':
        case 'hr':
        case 'keygen':
        case 'meta':
        case 'param':
        case 'source':
        case 'track':
        case 'wbr':
        case 'menuitem':
          for (var v in n)
            ((f = n[v]),
              n.hasOwnProperty(v) &&
                f != null &&
                !r.hasOwnProperty(v) &&
                ue(e, t, v, null, r, f))
          for (c in r)
            if (
              ((f = r[c]),
              (d = n[c]),
              r.hasOwnProperty(c) && f !== d && (f != null || d != null))
            )
              switch (c) {
                case 'children':
                case 'dangerouslySetInnerHTML':
                  if (f != null) throw Error(A(137, t))
                  break
                default:
                  ue(e, t, c, f, r, d)
              }
          return
        default:
          if (Sh(t)) {
            for (var x in n)
              ((f = n[x]),
                n.hasOwnProperty(x) &&
                  f !== void 0 &&
                  !r.hasOwnProperty(x) &&
                  oh(e, t, x, void 0, r, f))
            for (u in r)
              ((f = r[u]),
                (d = n[u]),
                !r.hasOwnProperty(u) ||
                  f === d ||
                  (f === void 0 && d === void 0) ||
                  oh(e, t, u, f, r, d))
            return
          }
      }
      for (var p in n)
        ((f = n[p]),
          n.hasOwnProperty(p) &&
            f != null &&
            !r.hasOwnProperty(p) &&
            ue(e, t, p, null, r, f))
      for (m in r)
        ((f = r[m]),
          (d = n[m]),
          !r.hasOwnProperty(m) ||
            f === d ||
            (f == null && d == null) ||
            ue(e, t, m, f, r, d))
    }
    function wv(e) {
      switch (e) {
        case 'css':
        case 'script':
        case 'font':
        case 'img':
        case 'image':
        case 'input':
        case 'link':
          return !0
        default:
          return !1
      }
    }
    function MM() {
      if (typeof performance.getEntriesByType == 'function') {
        for (
          var e = 0, t = 0, n = performance.getEntriesByType('resource'), r = 0;
          r < n.length;
          r++
        ) {
          var o = n[r],
            a = o.transferSize,
            i = o.initiatorType,
            l = o.duration
          if (a && l && wv(i)) {
            for (i = 0, l = o.responseEnd, r += 1; r < n.length; r++) {
              var s = n[r],
                c = s.startTime
              if (c > l) break
              var u = s.transferSize,
                m = s.initiatorType
              u &&
                wv(m) &&
                ((s = s.responseEnd),
                (i += u * (s < l ? 1 : (l - c) / (s - c))))
            }
            if ((--r, (t += (8 * (a + i)) / (o.duration / 1e3)), e++, 10 < e))
              break
          }
        }
        if (0 < e) return t / e / 1e6
      }
      return navigator.connection &&
        ((e = navigator.connection.downlink), typeof e == 'number')
        ? e
        : 5
    }
    var ah = null,
      ih = null
    function Ku(e) {
      return e.nodeType === 9 ? e : e.ownerDocument
    }
    function Nv(e) {
      switch (e) {
        case 'http://www.w3.org/2000/svg':
          return 1
        case 'http://www.w3.org/1998/Math/MathML':
          return 2
        default:
          return 0
      }
    }
    function Sx(e, t) {
      if (e === 0)
        switch (t) {
          case 'svg':
            return 1
          case 'math':
            return 2
          default:
            return 0
        }
      return e === 1 && t === 'foreignObject' ? 0 : e
    }
    function lh(e, t) {
      return (
        e === 'textarea' ||
        e === 'noscript' ||
        typeof t.children == 'string' ||
        typeof t.children == 'number' ||
        typeof t.children == 'bigint' ||
        (typeof t.dangerouslySetInnerHTML == 'object' &&
          t.dangerouslySetInnerHTML !== null &&
          t.dangerouslySetInnerHTML.__html != null)
      )
    }
    var yp = null
    function _M() {
      var e = window.event
      return e && e.type === 'popstate'
        ? e === yp
          ? !1
          : ((yp = e), !0)
        : ((yp = null), !1)
    }
    var xx = typeof setTimeout == 'function' ? setTimeout : void 0,
      wM = typeof clearTimeout == 'function' ? clearTimeout : void 0,
      zv = typeof Promise == 'function' ? Promise : void 0,
      NM =
        typeof queueMicrotask == 'function'
          ? queueMicrotask
          : typeof zv < 'u'
            ? function (e) {
                return zv.resolve(null).then(e).catch(zM)
              }
            : xx
    function zM(e) {
      setTimeout(function () {
        throw e
      })
    }
    function Io(e) {
      return e === 'head'
    }
    function Dv(e, t) {
      var n = t,
        r = 0
      do {
        var o = n.nextSibling
        if ((e.removeChild(n), o && o.nodeType === 8))
          if (((n = o.data), n === '/$' || n === '/&')) {
            if (r === 0) {
              ;(e.removeChild(o), nl(t))
              return
            }
            r--
          } else if (
            n === '$' ||
            n === '$?' ||
            n === '$~' ||
            n === '$!' ||
            n === '&'
          )
            r++
          else if (n === 'html') Es(e.ownerDocument.documentElement)
          else if (n === 'head') {
            ;((n = e.ownerDocument.head), Es(n))
            for (var a = n.firstChild; a; ) {
              var i = a.nextSibling,
                l = a.nodeName
              ;(a[Ps] ||
                l === 'SCRIPT' ||
                l === 'STYLE' ||
                (l === 'LINK' && a.rel.toLowerCase() === 'stylesheet') ||
                n.removeChild(a),
                (a = i))
            }
          } else n === 'body' && Es(e.ownerDocument.body)
        n = o
      } while (n)
      nl(t)
    }
    function Lv(e, t) {
      var n = e
      e = 0
      do {
        var r = n.nextSibling
        if (
          (n.nodeType === 1
            ? t
              ? ((n._stashedDisplay = n.style.display),
                (n.style.display = 'none'))
              : ((n.style.display = n._stashedDisplay || ''),
                n.getAttribute('style') === '' && n.removeAttribute('style'))
            : n.nodeType === 3 &&
              (t
                ? ((n._stashedText = n.nodeValue), (n.nodeValue = ''))
                : (n.nodeValue = n._stashedText || '')),
          r && r.nodeType === 8)
        )
          if (((n = r.data), n === '/$')) {
            if (e === 0) break
            e--
          } else (n !== '$' && n !== '$?' && n !== '$~' && n !== '$!') || e++
        n = r
      } while (n)
    }
    function sh(e) {
      var t = e.firstChild
      for (t && t.nodeType === 10 && (t = t.nextSibling); t; ) {
        var n = t
        switch (((t = t.nextSibling), n.nodeName)) {
          case 'HTML':
          case 'HEAD':
          case 'BODY':
            ;(sh(n), bh(n))
            continue
          case 'SCRIPT':
          case 'STYLE':
            continue
          case 'LINK':
            if (n.rel.toLowerCase() === 'stylesheet') continue
        }
        e.removeChild(n)
      }
    }
    function DM(e, t, n, r) {
      for (; e.nodeType === 1; ) {
        var o = n
        if (e.nodeName.toLowerCase() !== t.toLowerCase()) {
          if (!r && (e.nodeName !== 'INPUT' || e.type !== 'hidden')) break
        } else if (r) {
          if (!e[Ps])
            switch (t) {
              case 'meta':
                if (!e.hasAttribute('itemprop')) break
                return e
              case 'link':
                if (
                  ((a = e.getAttribute('rel')),
                  a === 'stylesheet' && e.hasAttribute('data-precedence'))
                )
                  break
                if (
                  a !== o.rel ||
                  e.getAttribute('href') !==
                    (o.href == null || o.href === '' ? null : o.href) ||
                  e.getAttribute('crossorigin') !==
                    (o.crossOrigin == null ? null : o.crossOrigin) ||
                  e.getAttribute('title') !== (o.title == null ? null : o.title)
                )
                  break
                return e
              case 'style':
                if (e.hasAttribute('data-precedence')) break
                return e
              case 'script':
                if (
                  ((a = e.getAttribute('src')),
                  (a !== (o.src == null ? null : o.src) ||
                    e.getAttribute('type') !==
                      (o.type == null ? null : o.type) ||
                    e.getAttribute('crossorigin') !==
                      (o.crossOrigin == null ? null : o.crossOrigin)) &&
                    a &&
                    e.hasAttribute('async') &&
                    !e.hasAttribute('itemprop'))
                )
                  break
                return e
              default:
                return e
            }
        } else if (t === 'input' && e.type === 'hidden') {
          var a = o.name == null ? null : '' + o.name
          if (o.type === 'hidden' && e.getAttribute('name') === a) return e
        } else return e
        if (((e = $n(e.nextSibling)), e === null)) break
      }
      return null
    }
    function LM(e, t, n) {
      if (t === '') return null
      for (; e.nodeType !== 3; )
        if (
          ((e.nodeType !== 1 ||
            e.nodeName !== 'INPUT' ||
            e.type !== 'hidden') &&
            !n) ||
          ((e = $n(e.nextSibling)), e === null)
        )
          return null
      return e
    }
    function Ex(e, t) {
      for (; e.nodeType !== 8; )
        if (
          ((e.nodeType !== 1 ||
            e.nodeName !== 'INPUT' ||
            e.type !== 'hidden') &&
            !t) ||
          ((e = $n(e.nextSibling)), e === null)
        )
          return null
      return e
    }
    function ch(e) {
      return e.data === '$?' || e.data === '$~'
    }
    function uh(e) {
      return (
        e.data === '$!' ||
        (e.data === '$?' && e.ownerDocument.readyState !== 'loading')
      )
    }
    function HM(e, t) {
      var n = e.ownerDocument
      if (e.data === '$~') e._reactRetry = t
      else if (e.data !== '$?' || n.readyState !== 'loading') t()
      else {
        var r = function () {
          ;(t(), n.removeEventListener('DOMContentLoaded', r))
        }
        ;(n.addEventListener('DOMContentLoaded', r), (e._reactRetry = r))
      }
    }
    function $n(e) {
      for (; e != null; e = e.nextSibling) {
        var t = e.nodeType
        if (t === 1 || t === 3) break
        if (t === 8) {
          if (
            ((t = e.data),
            t === '$' ||
              t === '$!' ||
              t === '$?' ||
              t === '$~' ||
              t === '&' ||
              t === 'F!' ||
              t === 'F')
          )
            break
          if (t === '/$' || t === '/&') return null
        }
      }
      return e
    }
    var fh = null
    function Hv(e) {
      e = e.nextSibling
      for (var t = 0; e; ) {
        if (e.nodeType === 8) {
          var n = e.data
          if (n === '/$' || n === '/&') {
            if (t === 0) return $n(e.nextSibling)
            t--
          } else
            (n !== '$' &&
              n !== '$!' &&
              n !== '$?' &&
              n !== '$~' &&
              n !== '&') ||
              t++
        }
        e = e.nextSibling
      }
      return null
    }
    function Vv(e) {
      e = e.previousSibling
      for (var t = 0; e; ) {
        if (e.nodeType === 8) {
          var n = e.data
          if (
            n === '$' ||
            n === '$!' ||
            n === '$?' ||
            n === '$~' ||
            n === '&'
          ) {
            if (t === 0) return e
            t--
          } else (n !== '/$' && n !== '/&') || t++
        }
        e = e.previousSibling
      }
      return null
    }
    function Cx(e, t, n) {
      switch (((t = Ku(n)), e)) {
        case 'html':
          if (((e = t.documentElement), !e)) throw Error(A(452))
          return e
        case 'head':
          if (((e = t.head), !e)) throw Error(A(453))
          return e
        case 'body':
          if (((e = t.body), !e)) throw Error(A(454))
          return e
        default:
          throw Error(A(451))
      }
    }
    function Es(e) {
      for (var t = e.attributes; t.length; ) e.removeAttributeNode(t[0])
      bh(e)
    }
    var Pn = new Map(),
      Uv = new Set()
    function Qu(e) {
      return typeof e.getRootNode == 'function'
        ? e.getRootNode()
        : e.nodeType === 9
          ? e
          : e.ownerDocument
    }
    var ro = ae.d
    ae.d = { f: VM, r: UM, D: BM, C: jM, L: $M, m: PM, X: kM, S: qM, M: FM }
    function VM() {
      var e = ro.f(),
        t = df()
      return e || t
    }
    function UM(e) {
      var t = ol(e)
      t !== null && t.tag === 5 && t.type === 'form' ? gS(t) : ro.r(e)
    }
    var sl = typeof document > 'u' ? null : document
    function Rx(e, t, n) {
      var r = sl
      if (r && typeof t == 'string' && t) {
        var o = Vn(t)
        ;((o = 'link[rel="' + e + '"][href="' + o + '"]'),
          typeof n == 'string' && (o += '[crossorigin="' + n + '"]'),
          Uv.has(o) ||
            (Uv.add(o),
            (e = { rel: e, crossOrigin: n, href: t }),
            r.querySelector(o) === null &&
              ((t = r.createElement('link')),
              _t(t, 'link', e),
              gt(t),
              r.head.appendChild(t))))
      }
    }
    function BM(e) {
      ;(ro.D(e), Rx('dns-prefetch', e, null))
    }
    function jM(e, t) {
      ;(ro.C(e, t), Rx('preconnect', e, t))
    }
    function $M(e, t, n) {
      ro.L(e, t, n)
      var r = sl
      if (r && e && t) {
        var o = 'link[rel="preload"][as="' + Vn(t) + '"]'
        t === 'image' && n && n.imageSrcSet
          ? ((o += '[imagesrcset="' + Vn(n.imageSrcSet) + '"]'),
            typeof n.imageSizes == 'string' &&
              (o += '[imagesizes="' + Vn(n.imageSizes) + '"]'))
          : (o += '[href="' + Vn(e) + '"]')
        var a = o
        switch (t) {
          case 'style':
            a = tl(e)
            break
          case 'script':
            a = cl(e)
        }
        Pn.has(a) ||
          ((e = Oe(
            {
              rel: 'preload',
              href: t === 'image' && n && n.imageSrcSet ? void 0 : e,
              as: t
            },
            n
          )),
          Pn.set(a, e),
          r.querySelector(o) !== null ||
            (t === 'style' && r.querySelector(Gs(a))) ||
            (t === 'script' && r.querySelector(Ks(a))) ||
            ((t = r.createElement('link')),
            _t(t, 'link', e),
            gt(t),
            r.head.appendChild(t)))
      }
    }
    function PM(e, t) {
      ro.m(e, t)
      var n = sl
      if (n && e) {
        var r = t && typeof t.as == 'string' ? t.as : 'script',
          o =
            'link[rel="modulepreload"][as="' +
            Vn(r) +
            '"][href="' +
            Vn(e) +
            '"]',
          a = o
        switch (r) {
          case 'audioworklet':
          case 'paintworklet':
          case 'serviceworker':
          case 'sharedworker':
          case 'worker':
          case 'script':
            a = cl(e)
        }
        if (
          !Pn.has(a) &&
          ((e = Oe({ rel: 'modulepreload', href: e }, t)),
          Pn.set(a, e),
          n.querySelector(o) === null)
        ) {
          switch (r) {
            case 'audioworklet':
            case 'paintworklet':
            case 'serviceworker':
            case 'sharedworker':
            case 'worker':
            case 'script':
              if (n.querySelector(Ks(a))) return
          }
          ;((r = n.createElement('link')),
            _t(r, 'link', e),
            gt(r),
            n.head.appendChild(r))
        }
      }
    }
    function qM(e, t, n) {
      ro.S(e, t, n)
      var r = sl
      if (r && e) {
        var o = ji(r).hoistableStyles,
          a = tl(e)
        t = t || 'default'
        var i = o.get(a)
        if (!i) {
          var l = { loading: 0, preload: null }
          if ((i = r.querySelector(Gs(a)))) l.loading = 5
          else {
            ;((e = Oe({ rel: 'stylesheet', href: e, 'data-precedence': t }, n)),
              (n = Pn.get(a)) && og(e, n))
            var s = (i = r.createElement('link'))
            ;(gt(s),
              _t(s, 'link', e),
              (s._p = new Promise(function (c, u) {
                ;((s.onload = c), (s.onerror = u))
              })),
              s.addEventListener('load', function () {
                l.loading |= 1
              }),
              s.addEventListener('error', function () {
                l.loading |= 2
              }),
              (l.loading |= 4),
              xu(i, t, r))
          }
          ;((i = { type: 'stylesheet', instance: i, count: 1, state: l }),
            o.set(a, i))
        }
      }
    }
    function kM(e, t) {
      ro.X(e, t)
      var n = sl
      if (n && e) {
        var r = ji(n).hoistableScripts,
          o = cl(e),
          a = r.get(o)
        a ||
          ((a = n.querySelector(Ks(o))),
          a ||
            ((e = Oe({ src: e, async: !0 }, t)),
            (t = Pn.get(o)) && ag(e, t),
            (a = n.createElement('script')),
            gt(a),
            _t(a, 'link', e),
            n.head.appendChild(a)),
          (a = { type: 'script', instance: a, count: 1, state: null }),
          r.set(o, a))
      }
    }
    function FM(e, t) {
      ro.M(e, t)
      var n = sl
      if (n && e) {
        var r = ji(n).hoistableScripts,
          o = cl(e),
          a = r.get(o)
        a ||
          ((a = n.querySelector(Ks(o))),
          a ||
            ((e = Oe({ src: e, async: !0, type: 'module' }, t)),
            (t = Pn.get(o)) && ag(e, t),
            (a = n.createElement('script')),
            gt(a),
            _t(a, 'link', e),
            n.head.appendChild(a)),
          (a = { type: 'script', instance: a, count: 1, state: null }),
          r.set(o, a))
      }
    }
    function Bv(e, t, n, r) {
      var o = (o = Bo.current) ? Qu(o) : null
      if (!o) throw Error(A(446))
      switch (e) {
        case 'meta':
        case 'title':
          return null
        case 'style':
          return typeof n.precedence == 'string' && typeof n.href == 'string'
            ? ((t = tl(n.href)),
              (n = ji(o).hoistableStyles),
              (r = n.get(t)),
              r ||
                ((r = { type: 'style', instance: null, count: 0, state: null }),
                n.set(t, r)),
              r)
            : { type: 'void', instance: null, count: 0, state: null }
        case 'link':
          if (
            n.rel === 'stylesheet' &&
            typeof n.href == 'string' &&
            typeof n.precedence == 'string'
          ) {
            e = tl(n.href)
            var a = ji(o).hoistableStyles,
              i = a.get(e)
            if (
              (i ||
                ((o = o.ownerDocument || o),
                (i = {
                  type: 'stylesheet',
                  instance: null,
                  count: 0,
                  state: { loading: 0, preload: null }
                }),
                a.set(e, i),
                (a = o.querySelector(Gs(e))) &&
                  !a._p &&
                  ((i.instance = a), (i.state.loading = 5)),
                Pn.has(e) ||
                  ((n = {
                    rel: 'preload',
                    as: 'style',
                    href: n.href,
                    crossOrigin: n.crossOrigin,
                    integrity: n.integrity,
                    media: n.media,
                    hrefLang: n.hrefLang,
                    referrerPolicy: n.referrerPolicy
                  }),
                  Pn.set(e, n),
                  a || XM(o, e, n, i.state))),
              t && r === null)
            )
              throw Error(A(528, ''))
            return i
          }
          if (t && r !== null) throw Error(A(529, ''))
          return null
        case 'script':
          return (
            (t = n.async),
            (n = n.src),
            typeof n == 'string' &&
            t &&
            typeof t != 'function' &&
            typeof t != 'symbol'
              ? ((t = cl(n)),
                (n = ji(o).hoistableScripts),
                (r = n.get(t)),
                r ||
                  ((r = {
                    type: 'script',
                    instance: null,
                    count: 0,
                    state: null
                  }),
                  n.set(t, r)),
                r)
              : { type: 'void', instance: null, count: 0, state: null }
          )
        default:
          throw Error(A(444, e))
      }
    }
    function tl(e) {
      return 'href="' + Vn(e) + '"'
    }
    function Gs(e) {
      return 'link[rel="stylesheet"][' + e + ']'
    }
    function Tx(e) {
      return Oe({}, e, { 'data-precedence': e.precedence, precedence: null })
    }
    function XM(e, t, n, r) {
      e.querySelector('link[rel="preload"][as="style"][' + t + ']')
        ? (r.loading = 1)
        : ((t = e.createElement('link')),
          (r.preload = t),
          t.addEventListener('load', function () {
            return (r.loading |= 1)
          }),
          t.addEventListener('error', function () {
            return (r.loading |= 2)
          }),
          _t(t, 'link', n),
          gt(t),
          e.head.appendChild(t))
    }
    function cl(e) {
      return '[src="' + Vn(e) + '"]'
    }
    function Ks(e) {
      return 'script[async]' + e
    }
    function jv(e, t, n) {
      if ((t.count++, t.instance === null))
        switch (t.type) {
          case 'style':
            var r = e.querySelector('style[data-href~="' + Vn(n.href) + '"]')
            if (r) return ((t.instance = r), gt(r), r)
            var o = Oe({}, n, {
              'data-href': n.href,
              'data-precedence': n.precedence,
              href: null,
              precedence: null
            })
            return (
              (r = (e.ownerDocument || e).createElement('style')),
              gt(r),
              _t(r, 'style', o),
              xu(r, n.precedence, e),
              (t.instance = r)
            )
          case 'stylesheet':
            o = tl(n.href)
            var a = e.querySelector(Gs(o))
            if (a) return ((t.state.loading |= 4), (t.instance = a), gt(a), a)
            ;((r = Tx(n)),
              (o = Pn.get(o)) && og(r, o),
              (a = (e.ownerDocument || e).createElement('link')),
              gt(a))
            var i = a
            return (
              (i._p = new Promise(function (l, s) {
                ;((i.onload = l), (i.onerror = s))
              })),
              _t(a, 'link', r),
              (t.state.loading |= 4),
              xu(a, n.precedence, e),
              (t.instance = a)
            )
          case 'script':
            return (
              (a = cl(n.src)),
              (o = e.querySelector(Ks(a)))
                ? ((t.instance = o), gt(o), o)
                : ((r = n),
                  (o = Pn.get(a)) && ((r = Oe({}, n)), ag(r, o)),
                  (e = e.ownerDocument || e),
                  (o = e.createElement('script')),
                  gt(o),
                  _t(o, 'link', r),
                  e.head.appendChild(o),
                  (t.instance = o))
            )
          case 'void':
            return null
          default:
            throw Error(A(443, t.type))
        }
      else
        t.type === 'stylesheet' &&
          (t.state.loading & 4) === 0 &&
          ((r = t.instance), (t.state.loading |= 4), xu(r, n.precedence, e))
      return t.instance
    }
    function xu(e, t, n) {
      for (
        var r = n.querySelectorAll(
            'link[rel="stylesheet"][data-precedence],style[data-precedence]'
          ),
          o = r.length ? r[r.length - 1] : null,
          a = o,
          i = 0;
        i < r.length;
        i++
      ) {
        var l = r[i]
        if (l.dataset.precedence === t) a = l
        else if (a !== o) break
      }
      a
        ? a.parentNode.insertBefore(e, a.nextSibling)
        : ((t = n.nodeType === 9 ? n.head : n), t.insertBefore(e, t.firstChild))
    }
    function og(e, t) {
      ;(e.crossOrigin == null && (e.crossOrigin = t.crossOrigin),
        e.referrerPolicy == null && (e.referrerPolicy = t.referrerPolicy),
        e.title == null && (e.title = t.title))
    }
    function ag(e, t) {
      ;(e.crossOrigin == null && (e.crossOrigin = t.crossOrigin),
        e.referrerPolicy == null && (e.referrerPolicy = t.referrerPolicy),
        e.integrity == null && (e.integrity = t.integrity))
    }
    var Eu = null
    function $v(e, t, n) {
      if (Eu === null) {
        var r = new Map(),
          o = (Eu = new Map())
        o.set(n, r)
      } else ((o = Eu), (r = o.get(n)), r || ((r = new Map()), o.set(n, r)))
      if (r.has(e)) return r
      for (
        r.set(e, null), n = n.getElementsByTagName(e), o = 0;
        o < n.length;
        o++
      ) {
        var a = n[o]
        if (
          !(
            a[Ps] ||
            a[At] ||
            (e === 'link' && a.getAttribute('rel') === 'stylesheet')
          ) &&
          a.namespaceURI !== 'http://www.w3.org/2000/svg'
        ) {
          var i = a.getAttribute(t) || ''
          i = e + i
          var l = r.get(i)
          l ? l.push(a) : r.set(i, [a])
        }
      }
      return r
    }
    function Pv(e, t, n) {
      ;((e = e.ownerDocument || e),
        e.head.insertBefore(
          n,
          t === 'title' ? e.querySelector('head > title') : null
        ))
    }
    function YM(e, t, n) {
      if (n === 1 || t.itemProp != null) return !1
      switch (e) {
        case 'meta':
        case 'title':
          return !0
        case 'style':
          if (
            typeof t.precedence != 'string' ||
            typeof t.href != 'string' ||
            t.href === ''
          )
            break
          return !0
        case 'link':
          if (
            typeof t.rel != 'string' ||
            typeof t.href != 'string' ||
            t.href === '' ||
            t.onLoad ||
            t.onError
          )
            break
          return t.rel === 'stylesheet'
            ? ((e = t.disabled), typeof t.precedence == 'string' && e == null)
            : !0
        case 'script':
          if (
            t.async &&
            typeof t.async != 'function' &&
            typeof t.async != 'symbol' &&
            !t.onLoad &&
            !t.onError &&
            t.src &&
            typeof t.src == 'string'
          )
            return !0
      }
      return !1
    }
    function Ax(e) {
      return !(e.type === 'stylesheet' && (e.state.loading & 3) === 0)
    }
    function GM(e, t, n, r) {
      if (
        n.type === 'stylesheet' &&
        (typeof r.media != 'string' || matchMedia(r.media).matches !== !1) &&
        (n.state.loading & 4) === 0
      ) {
        if (n.instance === null) {
          var o = tl(r.href),
            a = t.querySelector(Gs(o))
          if (a) {
            ;((t = a._p),
              t !== null &&
                typeof t == 'object' &&
                typeof t.then == 'function' &&
                (e.count++, (e = Zu.bind(e)), t.then(e, e)),
              (n.state.loading |= 4),
              (n.instance = a),
              gt(a))
            return
          }
          ;((a = t.ownerDocument || t),
            (r = Tx(r)),
            (o = Pn.get(o)) && og(r, o),
            (a = a.createElement('link')),
            gt(a))
          var i = a
          ;((i._p = new Promise(function (l, s) {
            ;((i.onload = l), (i.onerror = s))
          })),
            _t(a, 'link', r),
            (n.instance = a))
        }
        ;(e.stylesheets === null && (e.stylesheets = new Map()),
          e.stylesheets.set(n, t),
          (t = n.state.preload) &&
            (n.state.loading & 3) === 0 &&
            (e.count++,
            (n = Zu.bind(e)),
            t.addEventListener('load', n),
            t.addEventListener('error', n)))
      }
    }
    var vp = 0
    function KM(e, t) {
      return (
        e.stylesheets && e.count === 0 && Cu(e, e.stylesheets),
        0 < e.count || 0 < e.imgCount
          ? function (n) {
              var r = setTimeout(function () {
                if ((e.stylesheets && Cu(e, e.stylesheets), e.unsuspend)) {
                  var a = e.unsuspend
                  ;((e.unsuspend = null), a())
                }
              }, 6e4 + t)
              0 < e.imgBytes && vp === 0 && (vp = 62500 * MM())
              var o = setTimeout(
                function () {
                  if (
                    ((e.waitingForImages = !1),
                    e.count === 0 &&
                      (e.stylesheets && Cu(e, e.stylesheets), e.unsuspend))
                  ) {
                    var a = e.unsuspend
                    ;((e.unsuspend = null), a())
                  }
                },
                (e.imgBytes > vp ? 50 : 800) + t
              )
              return (
                (e.unsuspend = n),
                function () {
                  ;((e.unsuspend = null), clearTimeout(r), clearTimeout(o))
                }
              )
            }
          : null
      )
    }
    function Zu() {
      if (
        (this.count--,
        this.count === 0 && (this.imgCount === 0 || !this.waitingForImages))
      ) {
        if (this.stylesheets) Cu(this, this.stylesheets)
        else if (this.unsuspend) {
          var e = this.unsuspend
          ;((this.unsuspend = null), e())
        }
      }
    }
    var Wu = null
    function Cu(e, t) {
      ;((e.stylesheets = null),
        e.unsuspend !== null &&
          (e.count++,
          (Wu = new Map()),
          t.forEach(QM, e),
          (Wu = null),
          Zu.call(e)))
    }
    function QM(e, t) {
      if (!(t.state.loading & 4)) {
        var n = Wu.get(e)
        if (n) var r = n.get(null)
        else {
          ;((n = new Map()), Wu.set(e, n))
          for (
            var o = e.querySelectorAll(
                'link[data-precedence],style[data-precedence]'
              ),
              a = 0;
            a < o.length;
            a++
          ) {
            var i = o[a]
            ;(i.nodeName === 'LINK' || i.getAttribute('media') !== 'not all') &&
              (n.set(i.dataset.precedence, i), (r = i))
          }
          r && n.set(null, r)
        }
        ;((o = t.instance),
          (i = o.getAttribute('data-precedence')),
          (a = n.get(i) || r),
          a === r && n.set(null, o),
          n.set(i, o),
          this.count++,
          (r = Zu.bind(this)),
          o.addEventListener('load', r),
          o.addEventListener('error', r),
          a
            ? a.parentNode.insertBefore(o, a.nextSibling)
            : ((e = e.nodeType === 9 ? e.head : e),
              e.insertBefore(o, e.firstChild)),
          (t.state.loading |= 4))
      }
    }
    var Ls = {
      $$typeof: Yr,
      Provider: null,
      Consumer: null,
      _currentValue: Oa,
      _currentValue2: Oa,
      _threadCount: 0
    }
    function ZM(e, t, n, r, o, a, i, l, s) {
      ;((this.tag = 1),
        (this.containerInfo = e),
        (this.pingCache = this.current = this.pendingChildren = null),
        (this.timeoutHandle = -1),
        (this.callbackNode =
          this.next =
          this.pendingContext =
          this.context =
          this.cancelPendingCommit =
            null),
        (this.callbackPriority = 0),
        (this.expirationTimes = Fd(-1)),
        (this.entangledLanes =
          this.shellSuspendCounter =
          this.errorRecoveryDisabledLanes =
          this.expiredLanes =
          this.warmLanes =
          this.pingedLanes =
          this.suspendedLanes =
          this.pendingLanes =
            0),
        (this.entanglements = Fd(0)),
        (this.hiddenUpdates = Fd(null)),
        (this.identifierPrefix = r),
        (this.onUncaughtError = o),
        (this.onCaughtError = a),
        (this.onRecoverableError = i),
        (this.pooledCache = null),
        (this.pooledCacheLanes = 0),
        (this.formState = s),
        (this.incompleteTransitions = new Map()))
    }
    function Ox(e, t, n, r, o, a, i, l, s, c, u, m) {
      return (
        (e = new ZM(e, t, n, i, s, c, u, m, l)),
        (t = 1),
        a === !0 && (t |= 24),
        (a = dn(3, null, null, t)),
        (e.current = a),
        (a.stateNode = e),
        (t = Nh()),
        t.refCount++,
        (e.pooledCache = t),
        t.refCount++,
        (a.memoizedState = { element: r, isDehydrated: n, cache: t }),
        Lh(a),
        e
      )
    }
    function Mx(e) {
      return e ? ((e = Hi), e) : Hi
    }
    function _x(e, t, n, r, o, a) {
      ;((o = Mx(o)),
        r.context === null ? (r.context = o) : (r.pendingContext = o),
        (r = $o(t)),
        (r.payload = { element: n }),
        (a = a === void 0 ? null : a),
        a !== null && (r.callback = a),
        (n = Po(e, r, t)),
        n !== null && (It(n, e, t), ps(n, e, t)))
    }
    function qv(e, t) {
      if (((e = e.memoizedState), e !== null && e.dehydrated !== null)) {
        var n = e.retryLane
        e.retryLane = n !== 0 && n < t ? n : t
      }
    }
    function ig(e, t) {
      ;(qv(e, t), (e = e.alternate) && qv(e, t))
    }
    function wx(e) {
      if (e.tag === 13 || e.tag === 31) {
        var t = $a(e, 67108864)
        ;(t !== null && It(t, e, 67108864), ig(e, 67108864))
      }
    }
    function kv(e) {
      if (e.tag === 13 || e.tag === 31) {
        var t = vn()
        t = yh(t)
        var n = $a(e, t)
        ;(n !== null && It(n, e, t), ig(e, t))
      }
    }
    var Iu = !0
    function WM(e, t, n, r) {
      var o = H.T
      H.T = null
      var a = ae.p
      try {
        ;((ae.p = 2), lg(e, t, n, r))
      } finally {
        ;((ae.p = a), (H.T = o))
      }
    }
    function IM(e, t, n, r) {
      var o = H.T
      H.T = null
      var a = ae.p
      try {
        ;((ae.p = 8), lg(e, t, n, r))
      } finally {
        ;((ae.p = a), (H.T = o))
      }
    }
    function lg(e, t, n, r) {
      if (Iu) {
        var o = mh(r)
        if (o === null) (gp(e, t, r, Ju, n), Fv(e, r))
        else if (e_(o, e, t, n, r)) r.stopPropagation()
        else if ((Fv(e, r), t & 4 && -1 < JM.indexOf(e))) {
          for (; o !== null; ) {
            var a = ol(o)
            if (a !== null)
              switch (a.tag) {
                case 3:
                  if (
                    ((a = a.stateNode), a.current.memoizedState.isDehydrated)
                  ) {
                    var i = Ra(a.pendingLanes)
                    if (i !== 0) {
                      var l = a
                      for (l.pendingLanes |= 2, l.entangledLanes |= 2; i; ) {
                        var s = 1 << (31 - yn(i))
                        ;((l.entanglements[1] |= s), (i &= ~s))
                      }
                      ;(Rr(a), (oe & 6) === 0 && ((qu = hn() + 500), Ys(0, !1)))
                    }
                  }
                  break
                case 31:
                case 13:
                  ;((l = $a(a, 2)), l !== null && It(l, a, 2), df(), ig(a, 2))
              }
            if (((a = mh(r)), a === null && gp(e, t, r, Ju, n), a === o)) break
            o = a
          }
          o !== null && r.stopPropagation()
        } else gp(e, t, r, null, n)
      }
    }
    function mh(e) {
      return ((e = xh(e)), sg(e))
    }
    var Ju = null
    function sg(e) {
      if (((Ju = null), (e = _i(e)), e !== null)) {
        var t = Us(e)
        if (t === null) e = null
        else {
          var n = t.tag
          if (n === 13) {
            if (((e = Zv(t)), e !== null)) return e
            e = null
          } else if (n === 31) {
            if (((e = Wv(t)), e !== null)) return e
            e = null
          } else if (n === 3) {
            if (t.stateNode.current.memoizedState.isDehydrated)
              return t.tag === 3 ? t.stateNode.containerInfo : null
            e = null
          } else t !== e && (e = null)
        }
      }
      return ((Ju = e), null)
    }
    function Nx(e) {
      switch (e) {
        case 'beforetoggle':
        case 'cancel':
        case 'click':
        case 'close':
        case 'contextmenu':
        case 'copy':
        case 'cut':
        case 'auxclick':
        case 'dblclick':
        case 'dragend':
        case 'dragstart':
        case 'drop':
        case 'focusin':
        case 'focusout':
        case 'input':
        case 'invalid':
        case 'keydown':
        case 'keypress':
        case 'keyup':
        case 'mousedown':
        case 'mouseup':
        case 'paste':
        case 'pause':
        case 'play':
        case 'pointercancel':
        case 'pointerdown':
        case 'pointerup':
        case 'ratechange':
        case 'reset':
        case 'resize':
        case 'seeked':
        case 'submit':
        case 'toggle':
        case 'touchcancel':
        case 'touchend':
        case 'touchstart':
        case 'volumechange':
        case 'change':
        case 'selectionchange':
        case 'textInput':
        case 'compositionstart':
        case 'compositionend':
        case 'compositionupdate':
        case 'beforeblur':
        case 'afterblur':
        case 'beforeinput':
        case 'blur':
        case 'fullscreenchange':
        case 'focus':
        case 'hashchange':
        case 'popstate':
        case 'select':
        case 'selectstart':
          return 2
        case 'drag':
        case 'dragenter':
        case 'dragexit':
        case 'dragleave':
        case 'dragover':
        case 'mousemove':
        case 'mouseout':
        case 'mouseover':
        case 'pointermove':
        case 'pointerout':
        case 'pointerover':
        case 'scroll':
        case 'touchmove':
        case 'wheel':
        case 'mouseenter':
        case 'mouseleave':
        case 'pointerenter':
        case 'pointerleave':
          return 8
        case 'message':
          switch ($A()) {
            case tb:
              return 2
            case nb:
              return 8
            case Mu:
            case PA:
              return 32
            case rb:
              return 268435456
            default:
              return 32
          }
        default:
          return 32
      }
    }
    var dh = !1,
      Fo = null,
      Xo = null,
      Yo = null,
      Hs = new Map(),
      Vs = new Map(),
      zo = [],
      JM =
        'mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset'.split(
          ' '
        )
    function Fv(e, t) {
      switch (e) {
        case 'focusin':
        case 'focusout':
          Fo = null
          break
        case 'dragenter':
        case 'dragleave':
          Xo = null
          break
        case 'mouseover':
        case 'mouseout':
          Yo = null
          break
        case 'pointerover':
        case 'pointerout':
          Hs.delete(t.pointerId)
          break
        case 'gotpointercapture':
        case 'lostpointercapture':
          Vs.delete(t.pointerId)
      }
    }
    function rs(e, t, n, r, o, a) {
      return e === null || e.nativeEvent !== a
        ? ((e = {
            blockedOn: t,
            domEventName: n,
            eventSystemFlags: r,
            nativeEvent: a,
            targetContainers: [o]
          }),
          t !== null && ((t = ol(t)), t !== null && wx(t)),
          e)
        : ((e.eventSystemFlags |= r),
          (t = e.targetContainers),
          o !== null && t.indexOf(o) === -1 && t.push(o),
          e)
    }
    function e_(e, t, n, r, o) {
      switch (t) {
        case 'focusin':
          return ((Fo = rs(Fo, e, t, n, r, o)), !0)
        case 'dragenter':
          return ((Xo = rs(Xo, e, t, n, r, o)), !0)
        case 'mouseover':
          return ((Yo = rs(Yo, e, t, n, r, o)), !0)
        case 'pointerover':
          var a = o.pointerId
          return (Hs.set(a, rs(Hs.get(a) || null, e, t, n, r, o)), !0)
        case 'gotpointercapture':
          return (
            (a = o.pointerId),
            Vs.set(a, rs(Vs.get(a) || null, e, t, n, r, o)),
            !0
          )
      }
      return !1
    }
    function zx(e) {
      var t = _i(e.target)
      if (t !== null) {
        var n = Us(t)
        if (n !== null) {
          if (((t = n.tag), t === 13)) {
            if (((t = Zv(n)), t !== null)) {
              ;((e.blockedOn = t),
                O1(e.priority, function () {
                  kv(n)
                }))
              return
            }
          } else if (t === 31) {
            if (((t = Wv(n)), t !== null)) {
              ;((e.blockedOn = t),
                O1(e.priority, function () {
                  kv(n)
                }))
              return
            }
          } else if (
            t === 3 &&
            n.stateNode.current.memoizedState.isDehydrated
          ) {
            e.blockedOn = n.tag === 3 ? n.stateNode.containerInfo : null
            return
          }
        }
      }
      e.blockedOn = null
    }
    function Ru(e) {
      if (e.blockedOn !== null) return !1
      for (var t = e.targetContainers; 0 < t.length; ) {
        var n = mh(e.nativeEvent)
        if (n === null) {
          n = e.nativeEvent
          var r = new n.constructor(n.type, n)
          ;((Np = r), n.target.dispatchEvent(r), (Np = null))
        } else return ((t = ol(n)), t !== null && wx(t), (e.blockedOn = n), !1)
        t.shift()
      }
      return !0
    }
    function Xv(e, t, n) {
      Ru(e) && n.delete(t)
    }
    function t_() {
      ;((dh = !1),
        Fo !== null && Ru(Fo) && (Fo = null),
        Xo !== null && Ru(Xo) && (Xo = null),
        Yo !== null && Ru(Yo) && (Yo = null),
        Hs.forEach(Xv),
        Vs.forEach(Xv))
    }
    function su(e, t) {
      e.blockedOn === t &&
        ((e.blockedOn = null),
        dh ||
          ((dh = !0),
          lt.unstable_scheduleCallback(lt.unstable_NormalPriority, t_)))
    }
    var cu = null
    function Yv(e) {
      cu !== e &&
        ((cu = e),
        lt.unstable_scheduleCallback(lt.unstable_NormalPriority, function () {
          cu === e && (cu = null)
          for (var t = 0; t < e.length; t += 3) {
            var n = e[t],
              r = e[t + 1],
              o = e[t + 2]
            if (typeof r != 'function') {
              if (sg(r || n) === null) continue
              break
            }
            var a = ol(n)
            a !== null &&
              (e.splice(t, 3),
              (t -= 3),
              Gp(
                a,
                { pending: !0, data: o, method: n.method, action: r },
                r,
                o
              ))
          }
        }))
    }
    function nl(e) {
      function t(s) {
        return su(s, e)
      }
      ;(Fo !== null && su(Fo, e),
        Xo !== null && su(Xo, e),
        Yo !== null && su(Yo, e),
        Hs.forEach(t),
        Vs.forEach(t))
      for (var n = 0; n < zo.length; n++) {
        var r = zo[n]
        r.blockedOn === e && (r.blockedOn = null)
      }
      for (; 0 < zo.length && ((n = zo[0]), n.blockedOn === null); )
        (zx(n), n.blockedOn === null && zo.shift())
      if (((n = (e.ownerDocument || e).$$reactFormReplay), n != null))
        for (r = 0; r < n.length; r += 3) {
          var o = n[r],
            a = n[r + 1],
            i = o[Jt] || null
          if (typeof a == 'function') i || Yv(n)
          else if (i) {
            var l = null
            if (a && a.hasAttribute('formAction')) {
              if (((o = a), (i = a[Jt] || null))) l = i.formAction
              else if (sg(o) !== null) continue
            } else l = i.action
            ;(typeof l == 'function'
              ? (n[r + 1] = l)
              : (n.splice(r, 3), (r -= 3)),
              Yv(n))
          }
        }
    }
    function Dx() {
      function e(a) {
        a.canIntercept &&
          a.info === 'react-transition' &&
          a.intercept({
            handler: function () {
              return new Promise(function (i) {
                return (o = i)
              })
            },
            focusReset: 'manual',
            scroll: 'manual'
          })
      }
      function t() {
        ;(o !== null && (o(), (o = null)), r || setTimeout(n, 20))
      }
      function n() {
        if (!r && !navigation.transition) {
          var a = navigation.currentEntry
          a &&
            a.url != null &&
            navigation.navigate(a.url, {
              state: a.getState(),
              info: 'react-transition',
              history: 'replace'
            })
        }
      }
      if (typeof navigation == 'object') {
        var r = !1,
          o = null
        return (
          navigation.addEventListener('navigate', e),
          navigation.addEventListener('navigatesuccess', t),
          navigation.addEventListener('navigateerror', t),
          setTimeout(n, 100),
          function () {
            ;((r = !0),
              navigation.removeEventListener('navigate', e),
              navigation.removeEventListener('navigatesuccess', t),
              navigation.removeEventListener('navigateerror', t),
              o !== null && (o(), (o = null)))
          }
        )
      }
    }
    function cg(e) {
      this._internalRoot = e
    }
    gf.prototype.render = cg.prototype.render = function (e) {
      var t = this._internalRoot
      if (t === null) throw Error(A(409))
      var n = t.current,
        r = vn()
      _x(n, r, e, t, null, null)
    }
    gf.prototype.unmount = cg.prototype.unmount = function () {
      var e = this._internalRoot
      if (e !== null) {
        this._internalRoot = null
        var t = e.containerInfo
        ;(_x(e.current, 2, null, e, null, null), df(), (t[rl] = null))
      }
    }
    function gf(e) {
      this._internalRoot = e
    }
    gf.prototype.unstable_scheduleHydration = function (e) {
      if (e) {
        var t = sb()
        e = { blockedOn: null, target: e, priority: t }
        for (var n = 0; n < zo.length && t !== 0 && t < zo[n].priority; n++);
        ;(zo.splice(n, 0, e), n === 0 && zx(e))
      }
    }
    var Gv = Kv.version
    if (Gv !== '19.2.7') throw Error(A(527, Gv, '19.2.7'))
    ae.findDOMNode = function (e) {
      var t = e._reactInternals
      if (t === void 0)
        throw typeof e.render == 'function'
          ? Error(A(188))
          : ((e = Object.keys(e).join(',')), Error(A(268, e)))
      return (
        (e = DA(t)),
        (e = e !== null ? Iv(e) : null),
        (e = e === null ? null : e.stateNode),
        e
      )
    }
    var n_ = {
      bundleType: 0,
      version: '19.2.7',
      rendererPackageName: 'react-dom',
      currentDispatcherRef: H,
      reconcilerVersion: '19.2.7'
    }
    if (
      typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ < 'u' &&
      ((os = __REACT_DEVTOOLS_GLOBAL_HOOK__),
      !os.isDisabled && os.supportsFiber)
    )
      try {
        ;((Bs = os.inject(n_)), (gn = os))
      } catch {}
    var os
    yf.createRoot = function (e, t) {
      if (!Qv(e)) throw Error(A(299))
      var n = !1,
        r = '',
        o = RS,
        a = TS,
        i = AS
      return (
        t != null &&
          (t.unstable_strictMode === !0 && (n = !0),
          t.identifierPrefix !== void 0 && (r = t.identifierPrefix),
          t.onUncaughtError !== void 0 && (o = t.onUncaughtError),
          t.onCaughtError !== void 0 && (a = t.onCaughtError),
          t.onRecoverableError !== void 0 && (i = t.onRecoverableError)),
        (t = Ox(e, 1, !1, null, null, n, r, null, o, a, i, Dx)),
        (e[rl] = t.current),
        rg(e),
        new cg(t)
      )
    }
    yf.hydrateRoot = function (e, t, n) {
      if (!Qv(e)) throw Error(A(299))
      var r = !1,
        o = '',
        a = RS,
        i = TS,
        l = AS,
        s = null
      return (
        n != null &&
          (n.unstable_strictMode === !0 && (r = !0),
          n.identifierPrefix !== void 0 && (o = n.identifierPrefix),
          n.onUncaughtError !== void 0 && (a = n.onUncaughtError),
          n.onCaughtError !== void 0 && (i = n.onCaughtError),
          n.onRecoverableError !== void 0 && (l = n.onRecoverableError),
          n.formState !== void 0 && (s = n.formState)),
        (t = Ox(e, 1, !0, t, n ?? null, r, o, s, a, i, l, Dx)),
        (t.context = Mx(null)),
        (n = t.current),
        (r = vn()),
        (r = yh(r)),
        (o = $o(r)),
        (o.callback = null),
        Po(n, o, r),
        (n = r),
        (t.current.lanes = n),
        $s(t, n),
        Rr(t),
        (e[rl] = t.current),
        rg(e),
        new gf(t)
      )
    }
    yf.version = '19.2.7'
  })
  var ug = wn((H5, Vx) => {
    'use strict'
    function Hx() {
      if (
        !(
          typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ > 'u' ||
          typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE != 'function'
        )
      )
        try {
          __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(Hx)
        } catch (e) {
          console.error(e)
        }
    }
    ;(Hx(), (Vx.exports = Lx()))
  })
  var Xx = wn((ce) => {
    'use strict'
    /**
     * @license React
     * react-is.production.min.js
     *
     * Copyright (c) Facebook, Inc. and its affiliates.
     *
     * This source code is licensed under the MIT license found in the
     * LICENSE file in the root directory of this source tree.
     */ var mg = Symbol.for('react.element'),
      dg = Symbol.for('react.portal'),
      xf = Symbol.for('react.fragment'),
      Ef = Symbol.for('react.strict_mode'),
      Cf = Symbol.for('react.profiler'),
      Rf = Symbol.for('react.provider'),
      Tf = Symbol.for('react.context'),
      u_ = Symbol.for('react.server_context'),
      Af = Symbol.for('react.forward_ref'),
      Of = Symbol.for('react.suspense'),
      Mf = Symbol.for('react.suspense_list'),
      _f = Symbol.for('react.memo'),
      wf = Symbol.for('react.lazy'),
      f_ = Symbol.for('react.offscreen'),
      Fx
    Fx = Symbol.for('react.module.reference')
    function qn(e) {
      if (typeof e == 'object' && e !== null) {
        var t = e.$$typeof
        switch (t) {
          case mg:
            switch (((e = e.type), e)) {
              case xf:
              case Cf:
              case Ef:
              case Of:
              case Mf:
                return e
              default:
                switch (((e = e && e.$$typeof), e)) {
                  case u_:
                  case Tf:
                  case Af:
                  case wf:
                  case _f:
                  case Rf:
                    return e
                  default:
                    return t
                }
            }
          case dg:
            return t
        }
      }
    }
    ce.ContextConsumer = Tf
    ce.ContextProvider = Rf
    ce.Element = mg
    ce.ForwardRef = Af
    ce.Fragment = xf
    ce.Lazy = wf
    ce.Memo = _f
    ce.Portal = dg
    ce.Profiler = Cf
    ce.StrictMode = Ef
    ce.Suspense = Of
    ce.SuspenseList = Mf
    ce.isAsyncMode = function () {
      return !1
    }
    ce.isConcurrentMode = function () {
      return !1
    }
    ce.isContextConsumer = function (e) {
      return qn(e) === Tf
    }
    ce.isContextProvider = function (e) {
      return qn(e) === Rf
    }
    ce.isElement = function (e) {
      return typeof e == 'object' && e !== null && e.$$typeof === mg
    }
    ce.isForwardRef = function (e) {
      return qn(e) === Af
    }
    ce.isFragment = function (e) {
      return qn(e) === xf
    }
    ce.isLazy = function (e) {
      return qn(e) === wf
    }
    ce.isMemo = function (e) {
      return qn(e) === _f
    }
    ce.isPortal = function (e) {
      return qn(e) === dg
    }
    ce.isProfiler = function (e) {
      return qn(e) === Cf
    }
    ce.isStrictMode = function (e) {
      return qn(e) === Ef
    }
    ce.isSuspense = function (e) {
      return qn(e) === Of
    }
    ce.isSuspenseList = function (e) {
      return qn(e) === Mf
    }
    ce.isValidElementType = function (e) {
      return (
        typeof e == 'string' ||
        typeof e == 'function' ||
        e === xf ||
        e === Cf ||
        e === Ef ||
        e === Of ||
        e === Mf ||
        e === f_ ||
        (typeof e == 'object' &&
          e !== null &&
          (e.$$typeof === wf ||
            e.$$typeof === _f ||
            e.$$typeof === Rf ||
            e.$$typeof === Tf ||
            e.$$typeof === Af ||
            e.$$typeof === Fx ||
            e.getModuleId !== void 0))
      )
    }
    ce.typeOf = qn
  })
  var Gx = wn((t4, Yx) => {
    'use strict'
    Yx.exports = Xx()
  })
  var oE = wn((R4, Vf) => {
    'use strict'
    Vf.exports = Eg
    Vf.exports.isMobile = Eg
    Vf.exports.default = Eg
    var T_ =
        /(android|bb\d+|meego).+mobile|armv7l|avantgo|bada\/|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od)|iris|kindle|lge |maemo|midp|mmp|mobile.+firefox|netfront|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)\/|plucker|pocket|psp|redmi|series[46]0|samsungbrowser.*mobile|symbian|treo|up\.(browser|link)|vodafone|wap|windows (ce|phone)|xda|xiino/i,
      A_ = /CrOS/,
      O_ = /android|ipad|playbook|silk/i
    function Eg(e) {
      e || (e = {})
      let t = e.ua
      if (
        (!t && typeof navigator < 'u' && (t = navigator.userAgent),
        t &&
          t.headers &&
          typeof t.headers['user-agent'] == 'string' &&
          (t = t.headers['user-agent']),
        typeof t != 'string')
      )
        return !1
      let n = (T_.test(t) && !A_.test(t)) || (!!e.tablet && O_.test(t))
      return (
        !n &&
          e.tablet &&
          e.featureDetect &&
          navigator &&
          navigator.maxTouchPoints > 1 &&
          t.indexOf('Macintosh') !== -1 &&
          t.indexOf('Safari') !== -1 &&
          (n = !0),
        n
      )
    }
  })
  var I2 = wn((k0) => {
    'use strict'
    Object.defineProperty(k0, '__esModule', { value: !0 })
    var x5 = {
      icon: {
        tag: 'svg',
        attrs: { viewBox: '64 64 896 896', focusable: 'false' },
        children: [
          {
            tag: 'path',
            attrs: {
              d: 'M512 64C264.6 64 64 264.6 64 512s200.6 448 448 448 448-200.6 448-448S759.4 64 512 64zm0 820c-205.4 0-372-166.6-372-372s166.6-372 372-372 372 166.6 372 372-166.6 372-372 372z'
            }
          },
          {
            tag: 'path',
            attrs: {
              d: 'M623.6 316.7C593.6 290.4 554 276 512 276s-81.6 14.5-111.6 40.7C369.2 344 352 380.7 352 420v7.6c0 4.4 3.6 8 8 8h48c4.4 0 8-3.6 8-8V420c0-44.1 43.1-80 96-80s96 35.9 96 80c0 31.1-22 59.6-56.1 72.7-21.2 8.1-39.2 22.3-52.1 40.9-13.1 19-19.9 41.8-19.9 64.9V620c0 4.4 3.6 8 8 8h48c4.4 0 8-3.6 8-8v-22.7a48.3 48.3 0 0130.9-44.8c59-22.7 97.1-74.7 97.1-132.5.1-39.3-17.1-76-48.3-103.3zM472 732a40 40 0 1080 0 40 40 0 10-80 0z'
            }
          }
        ]
      },
      name: 'question-circle',
      theme: 'outlined'
    }
    k0.default = x5
  })
  var A5 = {}
  uA(A5, { mount: () => T5, unmount: () => nA })
  var bo = T(O()),
    tA = T(ug())
  var ut = T(O())
  function Ux(e) {
    var t,
      n,
      r = ''
    if (typeof e == 'string' || typeof e == 'number') r += e
    else if (typeof e == 'object')
      if (Array.isArray(e)) {
        var o = e.length
        for (t = 0; t < o; t++)
          e[t] && (n = Ux(e[t])) && (r && (r += ' '), (r += n))
      } else for (n in e) e[n] && (r && (r += ' '), (r += n))
    return r
  }
  function P() {
    for (var e, t, n = 0, r = '', o = arguments.length; n < o; n++)
      (e = arguments[n]) && (t = Ux(e)) && (r && (r += ' '), (r += t))
    return r
  }
  var Bx = T(O()),
    r_ = (e) => {
      let {
        children: t,
        prefixCls: n,
        id: r,
        classNames: o,
        styles: a,
        className: i,
        style: l
      } = e
      return Bx.createElement(
        'div',
        {
          id: r,
          className: P(`${n}-container`, o?.container, i),
          style: { ...a?.container, ...l },
          role: 'tooltip'
        },
        typeof t == 'function' ? t() : t
      )
    },
    Qs = r_
  var vf = T(O()),
    o_ = (e) => {
      let t = vf.useRef(e)
      return ((t.current = e), vf.useCallback((...r) => t.current?.(...r), []))
    },
    I = o_
  var ul = T(O())
  function we() {
    return !!(
      typeof window < 'u' &&
      window.document &&
      window.document.createElement
    )
  }
  var jx = we() ? ul.useLayoutEffect : ul.useEffect,
    a_ = (e, t) => {
      let n = ul.useRef(!0)
      ;(jx(() => e(n.current), t),
        jx(
          () => (
            (n.current = !1),
            () => {
              n.current = !0
            }
          ),
          []
        ))
    }
  var Ge = a_
  var fl = T(O()),
    i_ = (e) => {
      let t = fl.useRef(!1),
        [n, r] = fl.useState(e)
      fl.useEffect(
        () => (
          (t.current = !1),
          () => {
            t.current = !0
          }
        ),
        []
      )
      function o(a, i) {
        ;(i && t.current) || r(a)
      }
      return [n, o]
    },
    bf = i_
  var $x = T(O())
  function qa(e, t) {
    let [n, r] = (0, $x.useState)(e),
      o = t !== void 0 ? t : n
    return (
      Ge(
        (a) => {
          a || r(t)
        },
        [t]
      ),
      [o, r]
    )
  }
  var Zs = T(O())
  function s_() {
    return { ...Zs }.useId
  }
  var Px = 0
  var qx = s_(),
    Jo = qx
      ? function (t) {
          let n = qx()
          return t || n
        }
      : function (t) {
          let [n, r] = Zs.useState('ssr-id')
          return (
            Zs.useEffect(() => {
              let o = Px
              ;((Px += 1), r(`rc_unique_${o}`))
            }, []),
            t || n
          )
        }
  var kx = T(O())
  function oo(e, t, n) {
    let r = kx.useRef({})
    return (
      (!('value' in r.current) || n(r.current.condition, t)) &&
        ((r.current.value = e()), (r.current.condition = t)),
      r.current.value
    )
  }
  var Sf = T(O())
  function c_(e) {
    let [, t] = Sf.useReducer((a) => a + 1, 0),
      n = Sf.useRef(e),
      r = I(() => n.current),
      o = I((a) => {
        ;((n.current = typeof a == 'function' ? a(n.current) : a), t())
      })
    return [r, o]
  }
  var fg = c_
  var Nf = T(O()),
    Is = T(Gx())
  var m_ = Symbol.for('react.element'),
    d_ = Symbol.for('react.transitional.element'),
    p_ = Symbol.for('react.fragment')
  function Ws(e) {
    return (
      e &&
      typeof e == 'object' &&
      (e.$$typeof === m_ || e.$$typeof === d_) &&
      e.type === p_
    )
  }
  var h_ = Number(Nf.version.split('.')[0]),
    Kx = (e, t) => {
      typeof e == 'function'
        ? e(t)
        : typeof e == 'object' && e && 'current' in e && (e.current = t)
    },
    ml = (...e) => {
      let t = e.filter(Boolean)
      return t.length <= 1
        ? t[0]
        : (n) => {
            e.forEach((r) => {
              Kx(r, n)
            })
          }
    },
    ka = (...e) =>
      oo(
        () => ml(...e),
        e,
        (t, n) => t.length !== n.length || t.every((r, o) => r !== n[o])
      ),
    dl = (e) => {
      if (!e) return !1
      if (pg(e) && h_ >= 19) return !0
      let t = (0, Is.isMemo)(e) ? e.type.type : e.type
      return !(
        (typeof t == 'function' &&
          !t.prototype?.render &&
          t.$$typeof !== Is.ForwardRef) ||
        (typeof e == 'function' &&
          !e.prototype?.render &&
          e.$$typeof !== Is.ForwardRef)
      )
    }
  function pg(e) {
    return (0, Nf.isValidElement)(e) && !Ws(e)
  }
  var hg = (e) => pg(e) && dl(e),
    ao = (e) => {
      if (e && pg(e)) {
        let t = e
        return t.props.propertyIsEnumerable('ref') ? t.props.ref : t.ref
      }
      return null
    }
  function zf(e, t) {
    if (!e) return !1
    if (e.contains) return e.contains(t)
    let n = t
    for (; n; ) {
      if (n === e) return !0
      n = n.parentNode
    }
    return !1
  }
  var Qx = 'data-rc-order',
    Zx = 'data-rc-priority',
    g_ = 'rc-util-key',
    gg = new Map()
  function Wx({ mark: e } = {}) {
    return e ? (e.startsWith('data-') ? e : `data-${e}`) : g_
  }
  function Df(e) {
    return e.attachTo
      ? e.attachTo
      : document.querySelector('head') || document.body
  }
  function y_(e) {
    return e === 'queue' ? 'prependQueue' : e ? 'prepend' : 'append'
  }
  function yg(e) {
    return Array.from((gg.get(e) || e).children).filter(
      (t) => t.tagName === 'STYLE'
    )
  }
  function vg(e, t = {}) {
    if (!we()) return null
    let { csp: n, prepend: r, priority: o = 0 } = t,
      a = y_(r),
      i = a === 'prependQueue',
      l = document.createElement('style')
    ;(l.setAttribute(Qx, a),
      i && o && l.setAttribute(Zx, `${o}`),
      n?.nonce && (l.nonce = n?.nonce),
      (l.innerHTML = e))
    let s = Df(t),
      { firstChild: c } = s
    if (r) {
      if (i) {
        let u = (t.styles || yg(s)).filter((m) => {
          if (!['prepend', 'prependQueue'].includes(m.getAttribute(Qx)))
            return !1
          let f = Number(m.getAttribute(Zx) || 0)
          return o >= f
        })
        if (u.length) return (s.insertBefore(l, u[u.length - 1].nextSibling), l)
      }
      s.insertBefore(l, c)
    } else s.appendChild(l)
    return l
  }
  function Ix(e, t = {}) {
    let { styles: n } = t
    return ((n ||= yg(Df(t))), n.find((r) => r.getAttribute(Wx(t)) === e))
  }
  function rr(e, t = {}) {
    let n = Ix(e, t)
    n && Df(t).removeChild(n)
  }
  function v_(e, t) {
    let n = gg.get(e)
    if (!n || !zf(document, n)) {
      let r = vg('', t),
        { parentNode: o } = r
      ;(gg.set(e, o), e.removeChild(r))
    }
  }
  function Ht(e, t, n = {}) {
    let r = Df(n),
      o = yg(r),
      a = { ...n, styles: o }
    v_(r, a)
    let i = Ix(t, a)
    if (i)
      return (
        a.csp?.nonce && i.nonce !== a.csp?.nonce && (i.nonce = a.csp?.nonce),
        i.innerHTML !== e && (i.innerHTML = e),
        i
      )
    let l = vg(e, a)
    return (l.setAttribute(Wx(a), t), l)
  }
  function Tr(e) {
    return e instanceof HTMLElement || e instanceof SVGElement
  }
  function Fa(e) {
    return e && typeof e == 'object' && Tr(e.nativeElement)
      ? e.nativeElement
      : Tr(e)
        ? e
        : null
  }
  var bg = T(O())
  var Lf = (e) => {
    if (!e) return !1
    if (e instanceof Element) {
      if (e.offsetParent) return !0
      if (e.getBBox) {
        let { width: t, height: n } = e.getBBox()
        if (t || n) return !0
      }
      if (e.getBoundingClientRect) {
        let { width: t, height: n } = e.getBoundingClientRect()
        if (t || n) return !0
      }
    }
    return !1
  }
  function Jx(e) {
    return e?.getRootNode?.()
  }
  function b_(e) {
    return Jx(e) instanceof ShadowRoot
  }
  function ea(e) {
    return b_(e) ? Jx(e) : null
  }
  function S_(e) {
    let t = `rc-scrollbar-measure-${Math.random().toString(36).substring(7)}`,
      n = document.createElement('div')
    n.id = t
    let r = n.style
    ;((r.position = 'absolute'),
      (r.left = '0'),
      (r.top = '0'),
      (r.width = '100px'),
      (r.height = '100px'),
      (r.overflow = 'scroll'))
    let o, a
    if (e) {
      let s = getComputedStyle(e)
      ;((r.scrollbarColor = s.scrollbarColor),
        (r.scrollbarWidth = s.scrollbarWidth))
      let c = getComputedStyle(e, '::-webkit-scrollbar'),
        u = parseInt(c.width, 10),
        m = parseInt(c.height, 10)
      try {
        let f = u ? `width: ${c.width};` : '',
          d = m ? `height: ${c.height};` : ''
        Ht(
          `
#${t}::-webkit-scrollbar {
${f}
${d}
}`,
          t
        )
      } catch (f) {
        ;(console.error(f), (o = u), (a = m))
      }
    }
    document.body.appendChild(n)
    let i = e && o && !Number.isNaN(o) ? o : n.offsetWidth - n.clientWidth,
      l = e && a && !Number.isNaN(a) ? a : n.offsetHeight - n.clientHeight
    return (document.body.removeChild(n), rr(t), { width: i, height: l })
  }
  function Sg(e) {
    return typeof document > 'u' || !e || !(e instanceof Element)
      ? { width: 0, height: 0 }
      : S_(e)
  }
  var xg = {},
    x_ = [],
    E_ = (e) => {
      x_.push(e)
    }
  function eE(e, t) {}
  function C_(e, t) {}
  function tE() {
    xg = {}
  }
  function nE(e, t, n) {
    !t && !xg[n] && (e(!1, n), (xg[n] = !0))
  }
  function Hf(e, t) {
    nE(eE, e, t)
  }
  function rE(e, t) {
    nE(C_, e, t)
  }
  Hf.preMessage = E_
  Hf.resetWarned = tE
  Hf.noteOnce = rE
  var Ke = Hf
  function R_(e, t, n = !1) {
    let r = new Set()
    function o(a, i, l = 1) {
      let s = r.has(a)
      if ((Ke(!s, 'Warning: There may be circular references'), s)) return !1
      if (a === i) return !0
      if (n && l > 1) return !1
      r.add(a)
      let c = l + 1
      if (Array.isArray(a)) {
        if (!Array.isArray(i) || a.length !== i.length) return !1
        for (let u = 0; u < a.length; u++) if (!o(a[u], i[u], c)) return !1
        return !0
      }
      if (a && i && typeof a == 'object' && typeof i == 'object') {
        let u = Object.keys(a)
        return u.length !== Object.keys(i).length
          ? !1
          : u.every((m) => o(a[m], i[m], c))
      }
      return !1
    }
    return o(e, t)
  }
  var Xa = R_
  var M_ = T(oE())
  var __ = `accept acceptCharset accessKey action allowFullScreen allowTransparency
    alt async autoComplete autoFocus autoPlay capture cellPadding cellSpacing challenge
    charSet checked classID className colSpan cols content contentEditable contextMenu
    controls coords crossOrigin data dateTime default defer dir disabled download draggable
    encType form formAction formEncType formMethod formNoValidate formTarget frameBorder
    headers height hidden high href hrefLang htmlFor httpEquiv icon id inputMode integrity
    is keyParams keyType kind label lang list loop low manifest marginHeight marginWidth max maxLength media
    mediaGroup method min minLength multiple muted name noValidate nonce open
    optimum pattern placeholder poster preload radioGroup readOnly rel required
    reversed role rowSpan rows sandbox scope scoped scrolling seamless selected
    shape size sizes span spellCheck src srcDoc srcLang srcSet start step style
    summary tabIndex target title type useMap value width wmode wrap`,
    w_ = `onCopy onCut onPaste onCompositionEnd onCompositionStart onCompositionUpdate onKeyDown
    onKeyPress onKeyUp onFocus onBlur onChange onInput onSubmit onClick onContextMenu onDoubleClick
    onDrag onDragEnd onDragEnter onDragExit onDragLeave onDragOver onDragStart onDrop onMouseDown
    onMouseEnter onMouseLeave onMouseMove onMouseOut onMouseOver onMouseUp onSelect onTouchCancel
    onTouchEnd onTouchMove onTouchStart onScroll onWheel onAbort onCanPlay onCanPlayThrough
    onDurationChange onEmptied onEncrypted onEnded onError onLoadedData onLoadedMetadata
    onLoadStart onPause onPlay onPlaying onProgress onRateChange onSeeked onSeeking onStalled onSuspend onTimeUpdate onVolumeChange onWaiting onLoad onError`,
    O4 = `${__} ${w_}`.split(/[\s\n]+/)
  var iE = (e) => +setTimeout(e, 16),
    lE = (e) => clearTimeout(e)
  typeof window < 'u' &&
    'requestAnimationFrame' in window &&
    ((iE = (e) => window.requestAnimationFrame(e)),
    (lE = (e) => window.cancelAnimationFrame(e)))
  var aE = 0,
    Cg = new Map()
  function sE(e) {
    Cg.delete(e)
  }
  var cE = (e, t = 1) => {
    aE += 1
    let n = aE
    function r(o) {
      if (o === 0) (sE(n), e())
      else {
        let a = iE(() => {
          r(o - 1)
        })
        Cg.set(n, a)
      }
    }
    return (r(t), n)
  }
  cE.cancel = (e) => {
    let t = Cg.get(e)
    return (sE(e), lE(t))
  }
  var pl = cE
  var uE = T(O())
  function io(e, t = {}) {
    let n = []
    return (
      uE.default.Children.forEach(e, (r) => {
        ;(r == null && !t.keepEmpty) ||
          (Array.isArray(r)
            ? (n = n.concat(io(r)))
            : Ws(r) && r.props
              ? (n = n.concat(io(r.props.children, t)))
              : n.push(r))
      }),
      n
    )
  }
  function st(e, t) {
    let n = e
    for (let r = 0; r < t.length; r += 1) {
      if (n == null) return
      n = n[t[r]]
    }
    return n
  }
  function mE(e, t, n, r) {
    if (!t.length) return n
    let [o, ...a] = t,
      i
    return (
      !e && typeof o == 'number'
        ? (i = [])
        : Array.isArray(e)
          ? (i = [...e])
          : (i = { ...e }),
      r && n === void 0 && a.length === 1
        ? delete i[o][a[0]]
        : (i[o] = mE(i[o], a, n, r)),
      i
    )
  }
  function wt(e, t, n, r = !1) {
    return t.length && r && n === void 0 && !st(e, t.slice(0, -1))
      ? e
      : mE(e, t, n, r)
  }
  function N_(e) {
    return (
      typeof e == 'object' &&
      e !== null &&
      Object.getPrototypeOf(e) === Object.prototype
    )
  }
  function fE(e) {
    return Array.isArray(e) ? [] : {}
  }
  var z_ = typeof Reflect > 'u' ? Object.keys : Reflect.ownKeys
  function dE(e, t = {}) {
    let { prepareArray: n } = t,
      r = n || (() => []),
      o = fE(e[0])
    return (
      e.forEach((a) => {
        function i(l, s) {
          let c = new Set(s),
            u = st(a, l),
            m = Array.isArray(u)
          if (m || N_(u)) {
            if (!c.has(u)) {
              c.add(u)
              let f = st(o, l)
              ;(m
                ? (o = wt(o, l, r(f, u)))
                : (!f || typeof f != 'object') && (o = wt(o, l, fE(u))),
                z_(u).forEach((d) => {
                  Object.getOwnPropertyDescriptor(u, d).enumerable &&
                    i([...l, d], c)
                }))
            }
          } else o = wt(o, l, u)
        }
        i([])
      }),
      o
    )
  }
  function Ar(...e) {
    return dE(e)
  }
  var D_ = T(ug())
  var Uf = T(O()),
    L_ = T(Wl())
  var kn = T(O()),
    RE = T(Wl())
  var pE = T(O()),
    V_ = pE.createContext(null),
    Bf = V_
  var hE = !1
  function Rg(e) {
    return (typeof e == 'boolean' && (hE = e), hE)
  }
  var Ya = T(O())
  var gE = []
  function Tg(e, t) {
    let [n] = Ya.useState(() => (we() ? document.createElement('div') : null)),
      r = Ya.useRef(!1),
      o = Ya.useContext(Bf),
      [a, i] = Ya.useState(gE),
      l =
        o ||
        (r.current
          ? void 0
          : (u) => {
              i((m) => [u, ...m])
            })
    function s() {
      ;(n.parentElement || document.body.appendChild(n), (r.current = !0))
    }
    function c() {
      ;(n.parentElement?.removeChild(n), (r.current = !1))
    }
    return (
      Ge(() => (e ? (o ? o(s) : s()) : c(), c), [e]),
      Ge(() => {
        a.length && (a.forEach((u) => u()), i(gE))
      }, [a]),
      [n, l]
    )
  }
  var bE = T(O())
  function yE() {
    return (
      document.body.scrollHeight >
        (window.innerHeight || document.documentElement.clientHeight) &&
      window.innerWidth > document.body.offsetWidth
    )
  }
  var U_ = `rc-util-locker-${Date.now()}`,
    vE = 0
  function Ag(e) {
    let t = !!e,
      [n] = bE.useState(() => ((vE += 1), `${U_}_${vE}`))
    Ge(() => {
      if (t) {
        let r = Sg(document.body).width,
          o = yE()
        Ht(
          `
html body {
  overflow-y: hidden;
  ${o ? `width: calc(100% - ${r}px);` : ''}
}`,
          n
        )
      } else rr(n)
      return () => {
        rr(n)
      }
    }, [t, n])
  }
  var jf = T(O()),
    Ga = [],
    B_ = 200,
    SE = 0
  var xE = (e) => {
      if (e.key === 'Escape' && !e.isComposing) {
        if (Date.now() - SE < B_) return
        let n = Ga.length
        for (let r = n - 1; r >= 0; r -= 1)
          Ga[r].onEsc({ top: r === n - 1, event: e })
      }
    },
    EE = () => {
      SE = Date.now()
    }
  function j_() {
    ;(window.addEventListener('keydown', xE),
      window.addEventListener('compositionend', EE))
  }
  function $_() {
    Ga.length === 0 &&
      (window.removeEventListener('keydown', xE),
      window.removeEventListener('compositionend', EE))
  }
  function Og(e, t) {
    let n = Jo(),
      r = I(t),
      o = () => {
        Ga.find((i) => i.id === n) || Ga.push({ id: n, onEsc: r })
      },
      a = () => {
        Ga = Ga.filter((i) => i.id !== n)
      }
    ;((0, jf.useMemo)(() => {
      e ? o() : e || a()
    }, [e]),
      (0, jf.useEffect)(() => {
        if (e)
          return (
            o(),
            j_(),
            () => {
              ;(a(), $_())
            }
          )
      }, [e]))
  }
  var CE = (e) =>
      e === !1
        ? !1
        : !we() || !e
          ? null
          : typeof e == 'string'
            ? document.querySelector(e)
            : typeof e == 'function'
              ? e()
              : e,
    P_ = kn.forwardRef((e, t) => {
      let {
          open: n,
          autoLock: r,
          getContainer: o,
          debug: a,
          autoDestroy: i = !0,
          children: l,
          onEsc: s
        } = e,
        [c, u] = kn.useState(n),
        m = c || n
      kn.useEffect(() => {
        ;(i || n) && u(n)
      }, [n, i])
      let [f, d] = kn.useState(() => CE(o))
      kn.useEffect(() => {
        let S = CE(o)
        d(() => S ?? null)
      })
      let [b, v] = Tg(m && !f, a),
        x = f ?? b
      ;(Ag(r && n && we() && (x === b || x === document.body)), Og(n, s))
      let p = null
      l && dl(l) && t && (p = ao(l))
      let h = ka(p, t)
      if (!m || !we() || f === void 0) return null
      let g = x === !1 || Rg(),
        y = l
      return (
        t && (y = kn.cloneElement(l, { ref: h })),
        kn.createElement(
          Bf.Provider,
          { value: v },
          g ? y : (0, RE.createPortal)(y, x)
        )
      )
    }),
    TE = P_
  var Js = TE
  var Pf = T(O())
  var Fn = T(O())
  var or = T(O()),
    $f = or.createContext(null)
  function AE({ children: e, onBatchResize: t }) {
    let n = or.useRef(0),
      r = or.useRef([]),
      o = or.useContext($f),
      a = or.useCallback(
        (i, l, s) => {
          n.current += 1
          let c = n.current
          ;(r.current.push({ size: i, element: l, data: s }),
            Promise.resolve().then(() => {
              c === n.current && (t?.(r.current), (r.current = []))
            }),
            o?.(i, l, s))
        },
        [t, o]
      )
    return or.createElement($f.Provider, { value: a }, e)
  }
  var ec = T(O())
  var ta = new Map()
  function q_(e) {
    e.forEach((t) => {
      let { target: n } = t
      ta.get(n)?.forEach((r) => r(n))
    })
  }
  var Mg
  function OE() {
    return (Mg || (Mg = new ResizeObserver(q_)), Mg)
  }
  function ME(e, t) {
    ;(ta.has(e) || (ta.set(e, new Set()), OE().observe(e)), ta.get(e).add(t))
  }
  function _E(e, t) {
    ta.has(e) &&
      (ta.get(e).delete(t), ta.get(e).size || (OE().unobserve(e), ta.delete(e)))
  }
  function hl(e, t, n, r) {
    let o = ec.useRef({
        width: -1,
        height: -1,
        offsetWidth: -1,
        offsetHeight: -1
      }),
      a = I((s) => {
        let { width: c, height: u } = s.getBoundingClientRect(),
          { offsetWidth: m, offsetHeight: f } = s,
          d = Math.floor(c),
          b = Math.floor(u)
        if (
          o.current.width !== d ||
          o.current.height !== b ||
          o.current.offsetWidth !== m ||
          o.current.offsetHeight !== f
        ) {
          let v = { width: d, height: b, offsetWidth: m, offsetHeight: f }
          o.current = v
          let x = m === Math.round(c) ? c : m,
            p = f === Math.round(u) ? u : f,
            h = { ...v, offsetWidth: x, offsetHeight: p }
          ;(r?.(h, s),
            Promise.resolve().then(() => {
              n?.(h, s)
            }))
        }
      }),
      i = typeof t == 'function',
      l = ec.useRef(0)
    ec.useEffect(() => {
      let s = i ? t() : t
      return (
        s && e ? ME(s, a) : e && i && (l.current += 1),
        () => {
          s && _E(s, a)
        }
      )
    }, [e, i ? l.current : t])
  }
  function k_(e, t) {
    let { children: n, disabled: r, onResize: o, data: a } = e,
      i = Fn.useRef(null),
      l = Fn.useContext($f),
      s = typeof n == 'function',
      c = s ? n(i) : n,
      u = !s && Fn.isValidElement(c) && dl(c),
      m = u ? ao(c) : null,
      f = ka(m, i),
      d = () => Fa(i.current)
    return (
      Fn.useImperativeHandle(t, () => d()),
      hl(!r, d, o, (b, v) => {
        l?.(b, v, a)
      }),
      u ? Fn.cloneElement(c, { ref: f }) : c
    )
  }
  var F_ = Fn.forwardRef(k_),
    wE = F_
  function _g() {
    return (
      (_g = Object.assign
        ? Object.assign.bind()
        : function (e) {
            for (var t = 1; t < arguments.length; t++) {
              var n = arguments[t]
              for (var r in n)
                Object.prototype.hasOwnProperty.call(n, r) && (e[r] = n[r])
            }
            return e
          }),
      _g.apply(this, arguments)
    )
  }
  var X_ = 'rc-observer-key'
  function Y_(e, t) {
    let { children: n } = e
    return (typeof n == 'function' ? [n] : io(n)).map((o, a) => {
      let i = o?.key || `${X_}-${a}`
      return Pf.createElement(
        wE,
        _g({}, e, { key: i, ref: a === 0 ? t : void 0 }),
        o
      )
    })
  }
  var NE = Pf.forwardRef(Y_)
  NE.Collection = AE
  var zE = NE
  var Z = T(O())
  var nn = T(O()),
    XE = T(O())
  var gl = T(O()),
    wg = gl.createContext({}),
    G_ = (e) => {
      let { children: t, ...n } = e,
        r = gl.useMemo(() => ({ motion: n.motion }), [n.motion])
      return gl.createElement(wg.Provider, { value: r }, t)
    },
    Ng = G_
  var Ka = T(O()),
    so = T(O())
  var Xn = 'none',
    tc = 'appear',
    nc = 'enter',
    rc = 'leave',
    zg = 'none',
    tn = 'prepare',
    Or = 'start',
    lo = 'active'
  var qf = 'prepared'
  var BE = T(O()),
    jE = T(O())
  function DE(e, t) {
    let n = {}
    return (
      (n[e.toLowerCase()] = t.toLowerCase()),
      (n[`Webkit${e}`] = `webkit${t}`),
      (n[`Moz${e}`] = `moz${t}`),
      (n[`ms${e}`] = `MS${t}`),
      (n[`O${e}`] = `o${t.toLowerCase()}`),
      n
    )
  }
  function K_(e, t) {
    let n = {
      animationend: DE('Animation', 'AnimationEnd'),
      transitionend: DE('Transition', 'TransitionEnd')
    }
    return (
      e &&
        ('AnimationEvent' in t || delete n.animationend.animation,
        'TransitionEvent' in t || delete n.transitionend.transition),
      n
    )
  }
  var Q_ = K_(we(), typeof window < 'u' ? window : {}),
    LE = {}
  we() && ({ style: LE } = document.createElement('div'))
  var kf = {}
  function HE(e) {
    if (kf[e]) return kf[e]
    let t = Q_[e]
    if (t) {
      let n = Object.keys(t),
        r = n.length
      for (let o = 0; o < r; o += 1) {
        let a = n[o]
        if (Object.prototype.hasOwnProperty.call(t, a) && a in LE)
          return ((kf[e] = t[a]), kf[e])
      }
    }
    return ''
  }
  var VE = HE('animationend'),
    UE = HE('transitionend'),
    Ff = !!(VE && UE),
    Dg = VE || 'animationend',
    Lg = UE || 'transitionend'
  function Hg(e, t) {
    if (!e) return null
    if (typeof e == 'object') {
      let n = t.replace(/-\w/g, (r) => r[1].toUpperCase())
      return e[n]
    }
    return `${e}-${t}`
  }
  var $E = (e) => {
    let t = (0, jE.useRef)()
    function n(o) {
      o && (o.removeEventListener(Lg, e), o.removeEventListener(Dg, e))
    }
    function r(o) {
      ;(t.current && t.current !== o && n(t.current),
        o &&
          o !== t.current &&
          (o.addEventListener(Lg, e),
          o.addEventListener(Dg, e),
          (t.current = o)))
    }
    return (
      BE.useEffect(
        () => () => {
          ;(n(t.current), (t.current = null))
        },
        []
      ),
      [r, n]
    )
  }
  var Xf = T(O()),
    Z_ = we() ? Xf.useLayoutEffect : Xf.useEffect,
    Yf = Z_
  var qE = T(O())
  var Gf = T(O()),
    PE = () => {
      let e = Gf.useRef(null)
      function t() {
        pl.cancel(e.current)
      }
      function n(r, o = 2) {
        t()
        let a = pl(() => {
          o <= 1 ? r({ isCanceled: () => a !== e.current }) : n(r, o - 1)
        })
        e.current = a
      }
      return (
        Gf.useEffect(
          () => () => {
            t()
          },
          []
        ),
        [n, t]
      )
    }
  var W_ = [tn, Or, lo, 'end'],
    I_ = [tn, qf],
    Ug = !1,
    kE = !0
  function Kf(e) {
    return e === lo || e === 'end'
  }
  var FE = (e, t, n) => {
    let [r, o] = bf(zg),
      [a, i] = PE()
    function l() {
      o(tn, !0)
    }
    let s = t ? I_ : W_
    return (
      Yf(() => {
        if (r !== zg && r !== 'end') {
          let c = s.indexOf(r),
            u = s[c + 1],
            m = n(r)
          m === Ug
            ? o(u, !0)
            : u &&
              a((f) => {
                function d() {
                  f.isCanceled() || o(u, !0)
                }
                m === !0 ? d() : Promise.resolve(m).then(d)
              })
        }
      }, [e, r]),
      qE.useEffect(
        () => () => {
          i()
        },
        []
      ),
      [l, r]
    )
  }
  function Bg(
    e,
    t,
    n,
    {
      motionEnter: r = !0,
      motionAppear: o = !0,
      motionLeave: a = !0,
      motionDeadline: i,
      motionLeaveImmediately: l,
      onAppearPrepare: s,
      onEnterPrepare: c,
      onLeavePrepare: u,
      onAppearStart: m,
      onEnterStart: f,
      onLeaveStart: d,
      onAppearActive: b,
      onEnterActive: v,
      onLeaveActive: x,
      onAppearEnd: p,
      onEnterEnd: h,
      onLeaveEnd: g,
      onVisibleChanged: y
    }
  ) {
    let [S, R] = Ka.useState(),
      [E, C] = fg(Xn),
      [M, w] = Ka.useState([null, null]),
      _ = E(),
      z = (0, so.useRef)(!1),
      U = (0, so.useRef)(null)
    function L() {
      return n()
    }
    let V = (0, so.useRef)(!1)
    function F() {
      ;(C(Xn), w([null, null]))
    }
    let pe = I((k) => {
        let he = E()
        if (he === Xn) return
        let De = L()
        if (k && !k.deadline && k.target !== De) return
        let Ze = V.current,
          Le
        ;(he === tc && Ze
          ? (Le = p?.(De, k))
          : he === nc && Ze
            ? (Le = h?.(De, k))
            : he === rc && Ze && (Le = g?.(De, k)),
          Ze && Le !== !1 && F())
      }),
      [K] = $E(pe),
      $e = (k) => {
        switch (k) {
          case tc:
            return { [tn]: s, [Or]: m, [lo]: b }
          case nc:
            return { [tn]: c, [Or]: f, [lo]: v }
          case rc:
            return { [tn]: u, [Or]: d, [lo]: x }
          default:
            return {}
        }
      },
      ot = Ka.useMemo(() => $e(_), [_]),
      [ft, ze] = FE(_, !e, (k) => {
        if (k === tn) {
          let he = ot[tn]
          return he ? he(L()) : Ug
        }
        return (
          k in ot && w([ot[k]?.(L(), null) || null, k]),
          k === lo &&
            _ !== Xn &&
            (K(L()),
            i > 0 &&
              (clearTimeout(U.current),
              (U.current = setTimeout(() => {
                pe({ deadline: !0 })
              }, i)))),
          k === qf && F(),
          kE
        )
      }),
      xt = Kf(ze)
    V.current = xt
    let xe = (0, so.useRef)(null)
    ;(Yf(() => {
      if (z.current && xe.current === t) return
      R(t)
      let k = z.current
      z.current = !0
      let he
      ;(!k && t && o && (he = tc),
        k && t && r && (he = nc),
        ((k && !t && a) || (!k && l && !t && a)) && (he = rc))
      let De = $e(he)
      ;(he && (e || De[tn]) ? (C(he), ft()) : C(Xn), (xe.current = t))
    }, [t]),
      (0, so.useEffect)(() => {
        ;((_ === tc && !o) || (_ === nc && !r) || (_ === rc && !a)) && C(Xn)
      }, [o, r, a]),
      (0, so.useEffect)(
        () => () => {
          ;((z.current = !1), clearTimeout(U.current))
        },
        []
      ))
    let ie = Ka.useRef(!1)
    ;(0, so.useEffect)(() => {
      ;(S && (ie.current = !0),
        S !== void 0 &&
          _ === Xn &&
          ((ie.current || S) && y?.(S), (ie.current = !0)))
    }, [S, _])
    let Ee = M[0]
    ot[tn] && ze === Or && (Ee = { transition: 'none', ...Ee })
    let Pe = M[1]
    return [
      E,
      ze,
      Ee,
      S ?? t,
      !z.current && _ === Xn && e && o
        ? 'NONE'
        : ze === Or || ze === lo
          ? Pe === ze
          : !0
    ]
  }
  function jg(e) {
    return e?.length < 2
  }
  function YE(e) {
    let t = e
    typeof e == 'object' && ({ transitionSupport: t } = e)
    function n(o, a) {
      return !!(o.motionName && t && a !== !1)
    }
    let r = nn.forwardRef((o, a) => {
      let {
          visible: i = !0,
          removeOnLeave: l = !0,
          forceRender: s,
          children: c,
          motionName: u,
          leavedClassName: m,
          eventProps: f
        } = o,
        { motion: d } = nn.useContext(wg),
        b = n(o, d),
        v = (0, XE.useRef)()
      function x() {
        return Fa(v.current)
      }
      let [p, h, g, y, S] = Bg(b, i, x, o),
        R = p(),
        E = nn.useRef(y)
      y && (E.current = !0)
      let C = nn.useMemo(() => {
        let _ = {}
        return (
          Object.defineProperties(_, {
            nativeElement: { enumerable: !0, get: x },
            inMotion: { enumerable: !0, get: () => () => p() !== Xn },
            enableMotion: { enumerable: !0, get: () => () => b }
          }),
          _
        )
      }, [])
      nn.useImperativeHandle(a, () => C, [])
      let M = nn.useRef(0)
      S && (M.current += 1)
      let w = nn.useMemo(() => {
        if (S === 'NONE') return null
        let _,
          z = { ...f, visible: i }
        if (!c) _ = null
        else if (R === Xn)
          y
            ? (_ = c({ ...z }, v))
            : !l && E.current && m
              ? (_ = c({ ...z, className: m }, v))
              : s || (!l && !m)
                ? (_ = c({ ...z, style: { display: 'none' } }, v))
                : (_ = null)
        else {
          let U
          h === tn
            ? (U = 'prepare')
            : Kf(h)
              ? (U = 'active')
              : h === Or && (U = 'start')
          let L = Hg(u, `${R}-${U}`)
          _ = c(
            {
              ...z,
              className: P(Hg(u, R), {
                [L]: L && U,
                [u]: typeof u == 'string'
              }),
              style: g
            },
            v
          )
        }
        return _
      }, [M.current])
      if (jg(c) && hg(w)) {
        let _ = ao(w)
        if (_ !== v) return nn.cloneElement(w, { ref: ml(_, v) })
      }
      return w
    })
    return ((r.displayName = 'CSSMotion'), r)
  }
  var Qf = YE(Ff)
  var Qa = T(O())
  var Zf = 'keep',
    Wf = 'remove',
    Jf = 'removed'
  function J_(e) {
    let t
    return (
      e && typeof e == 'object' && 'key' in e ? (t = e) : (t = { key: e }),
      { ...t, key: String(t.key) }
    )
  }
  function If(e = []) {
    return e.map(J_)
  }
  function GE(e = [], t = []) {
    let n = [],
      r = 0,
      o = t.length,
      a = If(e),
      i = If(t)
    ;(a.forEach((c) => {
      let u = !1
      for (let m = r; m < o; m += 1) {
        let f = i[m]
        if (f.key === c.key) {
          ;(r < m &&
            ((n = n.concat(
              i.slice(r, m).map((d) => ({ ...d, status: 'add' }))
            )),
            (r = m)),
            n.push({ ...f, status: Zf }),
            (r += 1),
            (u = !0))
          break
        }
      }
      u || n.push({ ...c, status: Wf })
    }),
      r < o && (n = n.concat(i.slice(r).map((c) => ({ ...c, status: 'add' })))))
    let l = {}
    return (
      n.forEach(({ key: c }) => {
        l[c] = (l[c] || 0) + 1
      }),
      Object.keys(l)
        .filter((c) => l[c] > 1)
        .forEach((c) => {
          ;((n = n.filter(({ key: u, status: m }) => u !== c || m !== Wf)),
            n.forEach((u) => {
              u.key === c && (u.status = Zf)
            }))
        }),
      n
    )
  }
  function $g() {
    return (
      ($g = Object.assign
        ? Object.assign.bind()
        : function (e) {
            for (var t = 1; t < arguments.length; t++) {
              var n = arguments[t]
              for (var r in n)
                Object.prototype.hasOwnProperty.call(n, r) && (e[r] = n[r])
            }
            return e
          }),
      $g.apply(this, arguments)
    )
  }
  var tw = [
    'eventProps',
    'visible',
    'children',
    'motionName',
    'motionAppear',
    'motionEnter',
    'motionLeave',
    'motionLeaveImmediately',
    'motionDeadline',
    'removeOnLeave',
    'leavedClassName',
    'onAppearPrepare',
    'onAppearStart',
    'onAppearActive',
    'onAppearEnd',
    'onEnterStart',
    'onEnterActive',
    'onEnterEnd',
    'onLeaveStart',
    'onLeaveActive',
    'onLeaveEnd'
  ]
  function nw(e, t = Qf) {
    class n extends Qa.Component {
      static defaultProps = { component: 'div' }
      state = { keyEntities: [] }
      static getDerivedStateFromProps({ keys: o }, { keyEntities: a }) {
        let i = If(o)
        return {
          keyEntities: GE(a, i).filter((s) => {
            let c = a.find(({ key: u }) => s.key === u)
            return !(c && c.status === Jf && s.status === Wf)
          })
        }
      }
      removeKey = (o) => {
        this.setState(
          (a) => ({
            keyEntities: a.keyEntities.map((l) =>
              l.key !== o ? l : { ...l, status: Jf }
            )
          }),
          () => {
            let { keyEntities: a } = this.state
            a.filter(({ status: l }) => l !== Jf).length === 0 &&
              this.props.onAllRemoved &&
              this.props.onAllRemoved()
          }
        )
      }
      render() {
        let { keyEntities: o } = this.state,
          {
            component: a,
            children: i,
            onVisibleChanged: l,
            onAllRemoved: s,
            ...c
          } = this.props,
          u = a || Qa.Fragment,
          m = {}
        return (
          tw.forEach((f) => {
            ;((m[f] = c[f]), delete c[f])
          }),
          delete c.keys,
          Qa.createElement(
            u,
            c,
            o.map(({ status: f, ...d }, b) => {
              let v = f === 'add' || f === Zf
              return Qa.createElement(
                t,
                $g({}, m, {
                  key: d.key,
                  visible: v,
                  eventProps: d,
                  onVisibleChanged: (x) => {
                    ;(l?.(x, { key: d.key }), x || this.removeKey(d.key))
                  }
                }),
                jg(i)
                  ? (x) => i({ ...x, index: b })
                  : (x, p) => i({ ...x, index: b }, p)
              )
            })
          )
        )
      }
    }
    return n
  }
  var rw = nw(Ff)
  var na = Qf
  var rn = T(O())
  var em = T(O())
  function Pg(e) {
    let { prefixCls: t, align: n, arrow: r, arrowPos: o } = e,
      { className: a, content: i, style: l } = r || {},
      { x: s = 0, y: c = 0 } = o,
      u = em.useRef(null)
    if (!n || !n.points) return null
    let m = { position: 'absolute' }
    if (n.autoArrow !== !1) {
      let f = n.points[0],
        d = n.points[1],
        b = f[0],
        v = f[1],
        x = d[0],
        p = d[1]
      ;(b === x || !['t', 'b'].includes(b)
        ? (m.top = c)
        : b === 't'
          ? (m.top = 0)
          : (m.bottom = 0),
        v === p || !['l', 'r'].includes(v)
          ? (m.left = s)
          : v === 'l'
            ? (m.left = 0)
            : (m.right = 0))
    }
    return em.createElement(
      'div',
      { ref: u, className: P(`${t}-arrow`, a), style: { ...m, ...l } },
      i
    )
  }
  var kg = T(O())
  function qg() {
    return (
      (qg = Object.assign
        ? Object.assign.bind()
        : function (e) {
            for (var t = 1; t < arguments.length; t++) {
              var n = arguments[t]
              for (var r in n)
                Object.prototype.hasOwnProperty.call(n, r) && (e[r] = n[r])
            }
            return e
          }),
      qg.apply(this, arguments)
    )
  }
  function Fg(e) {
    let { prefixCls: t, open: n, zIndex: r, mask: o, motion: a, mobile: i } = e
    return o
      ? kg.createElement(
          na,
          qg({}, a, { motionAppear: !0, visible: n, removeOnLeave: !0 }),
          ({ className: l }) =>
            kg.createElement('div', {
              style: { zIndex: r },
              className: P(`${t}-mask`, i && `${t}-mobile-mask`, l)
            })
        )
      : null
  }
  var KE = T(O()),
    ow = KE.memo(
      ({ children: e }) => e,
      (e, t) => t.cache
    ),
    QE = ow
  function oc(e, t, n, r, o, a, i, l) {
    let s = 'auto',
      c = e ? {} : { left: '-1000vw', top: '-1000vh', right: s, bottom: s }
    if (!e && (t || !n)) {
      let { points: u } = r,
        m = r.dynamicInset || r._experimental?.dynamicInset,
        f = m && u[0][1] === 'r',
        d = m && u[0][0] === 'b'
      ;(f ? ((c.right = o), (c.left = s)) : ((c.left = i), (c.right = s)),
        d ? ((c.bottom = a), (c.top = s)) : ((c.top = l), (c.bottom = s)))
    }
    return c
  }
  function Xg() {
    return (
      (Xg = Object.assign
        ? Object.assign.bind()
        : function (e) {
            for (var t = 1; t < arguments.length; t++) {
              var n = arguments[t]
              for (var r in n)
                Object.prototype.hasOwnProperty.call(n, r) && (e[r] = n[r])
            }
            return e
          }),
      Xg.apply(this, arguments)
    )
  }
  var aw = rn.forwardRef((e, t) => {
      let {
          onEsc: n,
          popup: r,
          className: o,
          prefixCls: a,
          style: i,
          target: l,
          onVisibleChanged: s,
          open: c,
          keepDom: u,
          fresh: m,
          onClick: f,
          mask: d,
          arrow: b,
          arrowPos: v,
          align: x,
          motion: p,
          maskMotion: h,
          mobile: g,
          forceRender: y,
          getPopupContainer: S,
          autoDestroy: R,
          portal: E,
          children: C,
          zIndex: M,
          onMouseEnter: w,
          onMouseLeave: _,
          onPointerEnter: z,
          onPointerDownCapture: U,
          ready: L,
          offsetX: V,
          offsetY: F,
          offsetR: pe,
          offsetB: K,
          onAlign: $e,
          onPrepare: ot,
          onResize: ft,
          stretch: ze,
          targetWidth: xt,
          targetHeight: xe
        } = e,
        ie = typeof r == 'function' ? r() : r,
        Ee = c || u,
        Pe = !!g,
        [k, he, De] = rn.useMemo(
          () => (g ? [g.mask, g.maskMotion, g.motion] : [d, h, p]),
          [g, d, h, p]
        ),
        Ze = S?.length > 0,
        [Le, at] = rn.useState(!S || !Ze)
      Ge(() => {
        !Le && Ze && l && at(!0)
      }, [Le, Ze, l])
      let Tn = I((qe, zt) => {
          ;(ft?.(qe, zt), $e())
        }),
        X = oc(Pe, L, c, x, pe, K, V, F)
      if (!Le) return null
      let mt = {}
      return (
        ze &&
          (ze.includes('height') && xe
            ? (mt.height = xe)
            : ze.includes('minHeight') && xe && (mt.minHeight = xe),
          ze.includes('width') && xt
            ? (mt.width = xt)
            : ze.includes('minWidth') && xt && (mt.minWidth = xt)),
        c || (mt.pointerEvents = 'none'),
        rn.createElement(
          E,
          {
            open: y || Ee,
            getContainer: S && (() => S(l)),
            autoDestroy: R,
            onEsc: n
          },
          rn.createElement(Fg, {
            prefixCls: a,
            open: c,
            zIndex: M,
            mask: k,
            motion: he,
            mobile: Pe
          }),
          rn.createElement(zE, { onResize: Tn, disabled: !c }, (qe) =>
            rn.createElement(
              na,
              Xg(
                {
                  motionAppear: !0,
                  motionEnter: !0,
                  motionLeave: !0,
                  removeOnLeave: !1,
                  forceRender: y,
                  leavedClassName: `${a}-hidden`
                },
                De,
                {
                  onAppearPrepare: ot,
                  onEnterPrepare: ot,
                  visible: c,
                  onVisibleChanged: (zt) => {
                    ;(p?.onVisibleChanged?.(zt), s(zt))
                  }
                }
              ),
              ({ className: zt, style: Et }, Xt) => {
                let We = P(a, zt, o, { [`${a}-mobile`]: Pe })
                return rn.createElement(
                  'div',
                  {
                    ref: ml(qe, t, Xt),
                    className: We,
                    style: {
                      '--arrow-x': `${v.x || 0}px`,
                      '--arrow-y': `${v.y || 0}px`,
                      ...X,
                      ...mt,
                      ...Et,
                      boxSizing: 'border-box',
                      zIndex: M,
                      ...i
                    },
                    onMouseEnter: w,
                    onMouseLeave: _,
                    onPointerEnter: z,
                    onClick: f,
                    onPointerDownCapture: U
                  },
                  b &&
                    rn.createElement(Pg, {
                      prefixCls: a,
                      arrow: b,
                      arrowPos: v,
                      align: x
                    }),
                  rn.createElement(QE, { cache: !c && !m }, ie)
                )
              }
            )
          ),
          C
        )
      )
    }),
    tm = aw
  var Yg = T(O()),
    iw = Yg.createContext(null),
    yl = iw,
    nm = Yg.createContext(null)
  var WE = T(O())
  function ZE(e) {
    return e ? (Array.isArray(e) ? e : [e]) : []
  }
  function Gg(e, t, n) {
    return WE.useMemo(() => {
      let r = ZE(t ?? e),
        o = ZE(n ?? e),
        a = new Set(r),
        i = new Set(o)
      return (
        a.has('hover') && !a.has('click') && a.add('touch'),
        i.has('hover') && !i.has('click') && i.add('touch'),
        [a, i]
      )
    }, [e, t, n])
  }
  var Za = T(O())
  function lw(e = [], t = [], n) {
    let r = (o, a) => o[a] || ''
    return n ? r(e, 0) === r(t, 0) : r(e, 0) === r(t, 0) && r(e, 1) === r(t, 1)
  }
  function rm(e, t, n, r) {
    let { points: o } = n,
      a = Object.keys(e)
    for (let i = 0; i < a.length; i += 1) {
      let l = a[i]
      if (lw(e[l]?.points, o, r)) return `${t}-placement-${l}`
    }
    return ''
  }
  function ra(e) {
    return e.ownerDocument.defaultView
  }
  function ic(e) {
    let t = [],
      n = e?.parentElement,
      r = ['hidden', 'scroll', 'clip', 'auto']
    for (; n; ) {
      let {
        overflowX: o,
        overflowY: a,
        overflow: i
      } = ra(n).getComputedStyle(n)
      ;([o, a, i].some((l) => r.includes(l)) && t.push(n),
        (n = n.parentElement))
    }
    return t
  }
  function vl(e, t = 1) {
    return Number.isNaN(e) ? t : e
  }
  function ac(e) {
    return vl(parseFloat(e), 0)
  }
  function Kg(e, t) {
    let n = { ...e }
    return (
      (t || []).forEach((r) => {
        if (r instanceof HTMLBodyElement || r instanceof HTMLHtmlElement) return
        let {
            overflow: o,
            overflowClipMargin: a,
            borderTopWidth: i,
            borderBottomWidth: l,
            borderLeftWidth: s,
            borderRightWidth: c
          } = ra(r).getComputedStyle(r),
          u = r.getBoundingClientRect(),
          {
            offsetHeight: m,
            clientHeight: f,
            offsetWidth: d,
            clientWidth: b
          } = r,
          v = ac(i),
          x = ac(l),
          p = ac(s),
          h = ac(c),
          g = vl(Math.round((u.width / d) * 1e3) / 1e3),
          y = vl(Math.round((u.height / m) * 1e3) / 1e3),
          S = (d - b - p - h) * g,
          R = (m - f - v - x) * y,
          E = v * y,
          C = x * y,
          M = p * g,
          w = h * g,
          _ = 0,
          z = 0
        if (o === 'clip') {
          let pe = ac(a)
          ;((_ = pe * g), (z = pe * y))
        }
        let U = u.x + M - _,
          L = u.y + E - z,
          V = U + u.width + 2 * _ - M - w - S,
          F = L + u.height + 2 * z - E - C - R
        ;((n.left = Math.max(n.left, U)),
          (n.top = Math.max(n.top, L)),
          (n.right = Math.min(n.right, V)),
          (n.bottom = Math.min(n.bottom, F)))
      }),
      n
    )
  }
  function IE(e, t = 0) {
    let n = `${t}`,
      r = n.match(/^(.*)\%$/)
    return r ? e * (parseFloat(r[1]) / 100) : parseFloat(n)
  }
  function JE(e, t) {
    let [n, r] = t || []
    return [IE(e.width, n), IE(e.height, r)]
  }
  function eC(e = '') {
    return [e[0], e[1]]
  }
  function bl(e, t) {
    let n = t[0],
      r = t[1],
      o,
      a
    return (
      n === 't'
        ? (a = e.y)
        : n === 'b'
          ? (a = e.y + e.height)
          : (a = e.y + e.height / 2),
      r === 'l'
        ? (o = e.x)
        : r === 'r'
          ? (o = e.x + e.width)
          : (o = e.x + e.width / 2),
      { x: o, y: a }
    )
  }
  function oa(e, t) {
    let n = { t: 'b', b: 't', l: 'r', r: 'l' },
      r = [...e]
    return ((r[t] = n[e[t]] || 'c'), r)
  }
  function tC(e) {
    return e.join('')
  }
  function lc(e, t, n, r, o, a, i, l) {
    let [s, c] = Za.useState({
        ready: !1,
        offsetX: 0,
        offsetY: 0,
        offsetR: 0,
        offsetB: 0,
        arrowX: 0,
        arrowY: 0,
        scaleX: 1,
        scaleY: 1,
        align: o[r] || {}
      }),
      u = Za.useRef(0),
      m = Za.useMemo(() => (!t || l ? [] : ic(t)), [t]),
      f = Za.useRef({})
    e || (f.current = {})
    let b = I(() => {
        if (t && n && e && !l) {
          let Ct = function (B, Dt, Rt = mt) {
              let Xl = V.x + B,
                Yl = V.y + Dt,
                Bc = Xl + ie,
                X0 = Yl + xe,
                Ed = Math.max(Xl, Rt.left),
                Cd = Math.max(Yl, Rt.top),
                Rd = Math.min(Bc, Rt.right),
                N = Math.min(X0, Rt.bottom)
              return Math.max(0, (Rd - Ed) * (N - Cd))
            },
            pi = function () {
              ;((Lr = V.y + ge), (xo = Lr + xe), (Hr = V.x + J), (Eo = Hr + ie))
            },
            p = t,
            h = p.ownerDocument,
            g = ra(p),
            { position: y } = g.getComputedStyle(p),
            S = p.style.left,
            R = p.style.top,
            E = p.style.right,
            C = p.style.bottom,
            M = p.style.overflow,
            w = p.style.overflowX,
            _ = p.style.overflowY,
            z = { ...o[r], ...a },
            U = h.createElement('div')
          ;(p.parentElement?.appendChild(U),
            (U.style.left = `${p.offsetLeft}px`),
            (U.style.top = `${p.offsetTop}px`),
            (U.style.position = y),
            (U.style.height = `${p.offsetHeight}px`),
            (U.style.width = `${p.offsetWidth}px`),
            (p.style.left = '0'),
            (p.style.top = '0'),
            (p.style.right = 'auto'),
            (p.style.bottom = 'auto'),
            (p.style.overflow = 'hidden'))
          let L
          if (Array.isArray(n)) L = { x: n[0], y: n[1], width: 0, height: 0 }
          else {
            let B = n.getBoundingClientRect()
            ;((B.x = B.x ?? B.left),
              (B.y = B.y ?? B.top),
              (L = { x: B.x, y: B.y, width: B.width, height: B.height }))
          }
          let V = p.getBoundingClientRect(),
            { height: F, width: pe } = g.getComputedStyle(p)
          ;((V.x = V.x ?? V.left), (V.y = V.y ?? V.top))
          let {
              clientWidth: K,
              clientHeight: $e,
              scrollWidth: ot,
              scrollHeight: ft,
              scrollTop: ze,
              scrollLeft: xt
            } = h.documentElement,
            xe = V.height,
            ie = V.width,
            Ee = L.height,
            Pe = L.width,
            k = { left: 0, top: 0, right: K, bottom: $e },
            he = { left: -xt, top: -ze, right: ot - xt, bottom: ft - ze },
            { htmlRegion: De } = z,
            Ze = 'visible',
            Le = 'visibleFirst'
          De !== 'scroll' && De !== Le && (De = Ze)
          let at = De === Le,
            Tn = Kg(he, m),
            X = Kg(k, m),
            mt = De === Ze ? X : Tn,
            qe = at ? X : mt
          ;((p.style.left = 'auto'),
            (p.style.top = 'auto'),
            (p.style.right = '0'),
            (p.style.bottom = '0'))
          let zt = p.getBoundingClientRect()
          ;((p.style.left = S),
            (p.style.top = R),
            (p.style.right = E),
            (p.style.bottom = C),
            (p.style.overflow = M),
            (p.style.overflowX = w),
            (p.style.overflowY = _),
            p.parentElement?.removeChild(U))
          let Et = vl(Math.round((ie / parseFloat(pe)) * 1e3) / 1e3),
            Xt = vl(Math.round((xe / parseFloat(F)) * 1e3) / 1e3)
          if (Et === 0 || Xt === 0 || (Tr(n) && !Lf(n))) return
          let { offset: We, targetOffset: mr } = z,
            [dt, ke] = JE(V, We),
            [ln, zr] = JE(L, mr)
          ;((L.x -= ln), (L.y -= zr))
          let [dr, pr] = z.points || [],
            hr = eC(pr),
            ne = eC(dr),
            gr = bl(L, hr),
            sn = bl(V, ne),
            An = { ...z },
            Fe = [ne, hr],
            J = gr.x - sn.x + dt,
            ge = gr.y - sn.y + ke,
            Ce = Ct(J, ge),
            On = Ct(J, ge, X),
            Zn = bl(L, ['t', 'l']),
            Wn = bl(V, ['t', 'l']),
            Dr = bl(L, ['b', 'r']),
            ga = bl(V, ['b', 'r']),
            ya = z.overflow || {},
            { adjustX: kl, adjustY: So, shiftX: fi, shiftY: mi } = ya,
            di = (B) => (typeof B == 'boolean' ? B : B >= 0),
            Lr,
            xo,
            Hr,
            Eo
          pi()
          let hi = di(So),
            In = ne[0] === hr[0]
          if (hi && ne[0] === 't' && (xo > qe.bottom || f.current.bt)) {
            let B = ge
            In ? (B -= xe - Ee) : (B = Zn.y - ga.y - ke)
            let Dt = Ct(J, B),
              Rt = Ct(J, B, X)
            Dt > Ce || (Dt === Ce && (!at || Rt >= On))
              ? ((f.current.bt = !0),
                (ge = B),
                (ke = -ke),
                (Fe = [oa(Fe[0], 0), oa(Fe[1], 0)]))
              : (f.current.bt = !1)
          }
          if (hi && ne[0] === 'b' && (Lr < qe.top || f.current.tb)) {
            let B = ge
            In ? (B += xe - Ee) : (B = Dr.y - Wn.y - ke)
            let Dt = Ct(J, B),
              Rt = Ct(J, B, X)
            Dt > Ce || (Dt === Ce && (!at || Rt >= On))
              ? ((f.current.tb = !0),
                (ge = B),
                (ke = -ke),
                (Fe = [oa(Fe[0], 0), oa(Fe[1], 0)]))
              : (f.current.tb = !1)
          }
          let Vr = di(kl),
            Yt = ne[1] === hr[1]
          if (Vr && ne[1] === 'l' && (Eo > qe.right || f.current.rl)) {
            let B = J
            Yt ? (B -= ie - Pe) : (B = Zn.x - ga.x - dt)
            let Dt = Ct(B, ge),
              Rt = Ct(B, ge, X)
            Dt > Ce || (Dt === Ce && (!at || Rt >= On))
              ? ((f.current.rl = !0),
                (J = B),
                (dt = -dt),
                (Fe = [oa(Fe[0], 1), oa(Fe[1], 1)]))
              : (f.current.rl = !1)
          }
          if (Vr && ne[1] === 'r' && (Hr < qe.left || f.current.lr)) {
            let B = J
            Yt ? (B += ie - Pe) : (B = Dr.x - Wn.x - dt)
            let Dt = Ct(B, ge),
              Rt = Ct(B, ge, X)
            Dt > Ce || (Dt === Ce && (!at || Rt >= On))
              ? ((f.current.lr = !0),
                (J = B),
                (dt = -dt),
                (Fe = [oa(Fe[0], 1), oa(Fe[1], 1)]))
              : (f.current.lr = !1)
          }
          ;((An.points = [tC(Fe[0]), tC(Fe[1])]), pi())
          let pt = fi === !0 ? 0 : fi
          typeof pt == 'number' &&
            (Hr < X.left &&
              ((J -= Hr - X.left - dt),
              L.x + Pe < X.left + pt && (J += L.x - X.left + Pe - pt)),
            Eo > X.right &&
              ((J -= Eo - X.right - dt),
              L.x > X.right - pt && (J += L.x - X.right + pt)))
          let Mn = mi === !0 ? 0 : mi
          typeof Mn == 'number' &&
            (Lr < X.top &&
              ((ge -= Lr - X.top - ke),
              L.y + Ee < X.top + Mn && (ge += L.y - X.top + Ee - Mn)),
            xo > X.bottom &&
              ((ge -= xo - X.bottom - ke),
              L.y > X.bottom - Mn && (ge += L.y - X.bottom + Mn)))
          let _n = V.x + J,
            Bt = _n + ie,
            Jn = V.y + ge,
            gi = Jn + xe,
            yi = L.x,
            He = yi + Pe,
            va = L.y,
            Fl = va + Ee,
            Ve = Math.max(_n, yi),
            Gt = Math.min(Bt, He),
            yr = (Ve + Gt) / 2 - _n,
            cn = Math.max(Jn, va),
            ba = Math.min(gi, Fl),
            Ro = (cn + ba) / 2 - Jn
          i?.(t, An)
          let Sa = zt.right - V.x - (J + V.width),
            xa = zt.bottom - V.y - (ge + V.height)
          ;(Et === 1 && ((J = Math.floor(J)), (Sa = Math.floor(Sa))),
            Xt === 1 && ((ge = Math.floor(ge)), (xa = Math.floor(xa))))
          let un = {
            ready: !0,
            offsetX: J / Et,
            offsetY: ge / Xt,
            offsetR: Sa / Et,
            offsetB: xa / Xt,
            arrowX: yr / Et,
            arrowY: Ro / Xt,
            scaleX: Et,
            scaleY: Xt,
            align: An
          }
          c(un)
        }
      }),
      v = () => {
        u.current += 1
        let p = u.current
        Promise.resolve().then(() => {
          u.current === p && b()
        })
      },
      x = () => {
        c((p) => ({ ...p, ready: !1 }))
      }
    return (
      Ge(x, [r]),
      Ge(() => {
        e || x()
      }, [e]),
      [
        s.ready,
        s.offsetX,
        s.offsetY,
        s.offsetR,
        s.offsetB,
        s.arrowX,
        s.arrowY,
        s.scaleX,
        s.scaleY,
        s.align,
        v
      ]
    )
  }
  var om = T(O())
  function sc() {
    let e = om.useRef(null),
      t = () => {
        e.current && (clearTimeout(e.current), (e.current = null))
      },
      n = (r, o) => {
        ;(t(),
          o === 0
            ? r()
            : (e.current = setTimeout(() => {
                r()
              }, o * 1e3)))
      }
    return (
      om.useEffect(
        () => () => {
          t()
        },
        []
      ),
      n
    )
  }
  function Qg(e, t, n, r, o) {
    Ge(() => {
      if (e && t && n) {
        let m = function () {
            ;(r(), o())
          },
          a = t,
          i = n,
          l = ic(a),
          s = ic(i),
          c = ra(i),
          u = new Set([c, ...l, ...s])
        return (
          u.forEach((f) => {
            f.addEventListener('scroll', m, { passive: !0 })
          }),
          c.addEventListener('resize', m, { passive: !0 }),
          r(),
          () => {
            u.forEach((f) => {
              ;(f.removeEventListener('scroll', m),
                c.removeEventListener('resize', m))
            })
          }
        )
      }
    }, [e, t, n])
  }
  var cc = T(O())
  function Zg(e, t, n, r, o, a, i, l) {
    let s = cc.useRef(e)
    s.current = e
    let c = cc.useRef(!1)
    cc.useEffect(() => {
      if (t && r && (!o || a)) {
        let m = () => {
            c.current = !1
          },
          f = (v) => {
            s.current &&
              !i(v.composedPath?.()?.[0] || v.target) &&
              !c.current &&
              l(!1)
          },
          d = ra(r)
        ;(d.addEventListener('pointerdown', m, !0),
          d.addEventListener('mousedown', f, !0),
          d.addEventListener('contextmenu', f, !0))
        let b = ea(n)
        return (
          b &&
            (b.addEventListener('mousedown', f, !0),
            b.addEventListener('contextmenu', f, !0)),
          () => {
            ;(d.removeEventListener('pointerdown', m, !0),
              d.removeEventListener('mousedown', f, !0),
              d.removeEventListener('contextmenu', f, !0),
              b &&
                (b.removeEventListener('mousedown', f, !0),
                b.removeEventListener('contextmenu', f, !0)))
          }
        )
      }
    }, [t, n, r, o, a])
    function u() {
      c.current = !0
    }
    return u
  }
  var Qe = T(O())
  var uc = T(O())
  function Wg() {
    let [e, t] = uc.default.useState(null),
      [n, r] = uc.default.useState(!1),
      [o, a] = uc.default.useState(!1),
      i = uc.default.useRef(null),
      l = I((c) => {
        c === !1
          ? ((i.current = null), r(!1))
          : o && n
            ? (i.current = c)
            : (r(!0), t(c), (i.current = null), n || a(!0))
      }),
      s = I((c) => {
        c
          ? (a(!1), i.current && (t(i.current), (i.current = null)))
          : (a(!1), (i.current = null))
      })
    return [l, n, e, s]
  }
  var fc = T(O())
  function Ig() {
    return (
      (Ig = Object.assign
        ? Object.assign.bind()
        : function (e) {
            for (var t = 1; t < arguments.length; t++) {
              var n = arguments[t]
              for (var r in n)
                Object.prototype.hasOwnProperty.call(n, r) && (e[r] = n[r])
            }
            return e
          }),
      Ig.apply(this, arguments)
    )
  }
  var sw = (e) => {
      let {
          prefixCls: t,
          isMobile: n,
          ready: r,
          open: o,
          align: a,
          offsetR: i,
          offsetB: l,
          offsetX: s,
          offsetY: c,
          arrowPos: u,
          popupSize: m,
          motion: f,
          uniqueContainerClassName: d,
          uniqueContainerStyle: b
        } = e,
        v = `${t}-unique-container`,
        [x, p] = fc.default.useState(!1),
        h = oc(n, r, o, a, i, l, s, c),
        g = fc.default.useRef(h)
      r && (g.current = h)
      let y = {}
      return (
        m && ((y.width = m.width), (y.height = m.height)),
        fc.default.createElement(
          na,
          Ig(
            {
              motionAppear: !0,
              motionEnter: !0,
              motionLeave: !0,
              removeOnLeave: !1,
              leavedClassName: `${v}-hidden`
            },
            f,
            {
              visible: o,
              onVisibleChanged: (S) => {
                p(S)
              }
            }
          ),
          ({ className: S, style: R }) => {
            let E = P(v, S, d, { [`${v}-visible`]: x })
            return fc.default.createElement('div', {
              className: E,
              style: {
                '--arrow-x': `${u?.x || 0}px`,
                '--arrow-y': `${u?.y || 0}px`,
                ...g.current,
                ...y,
                ...R,
                ...b
              }
            })
          }
        )
      )
    },
    nC = sw
  var cw = ({ children: e, postTriggerProps: t }) => {
      let [n, r, o, a] = Wg(),
        i = Qe.useMemo(() => (!o || !t ? o : t(o)), [o, t]),
        [l, s] = Qe.useState(null),
        [c, u] = Qe.useState(null),
        m = Qe.useRef(null),
        f = I((K) => {
          ;((m.current = K), Tr(K) && l !== K && s(K))
        }),
        d = Qe.useRef(null),
        b = sc(),
        v = I((K, $e) => {
          ;((d.current = $e),
            b(() => {
              n(K)
            }, K.delay))
        }),
        x = (K) => {
          b(() => {
            d.current?.() || n(!1)
          }, K)
        },
        p = I((K) => {
          a(K)
        }),
        [h, g, y, S, R, E, C, , , M, w] = lc(
          r,
          l,
          i?.target,
          i?.popupPlacement,
          i?.builtinPlacements || {},
          i?.popupAlign,
          void 0,
          !1
        ),
        _ = Qe.useMemo(() => {
          if (!i) return ''
          let K = rm(i.builtinPlacements || {}, i.prefixCls || '', M, !1)
          return P(K, i.getPopupClassNameFromAlign?.(M))
        }, [
          M,
          i?.getPopupClassNameFromAlign,
          i?.builtinPlacements,
          i?.prefixCls
        ]),
        z = Qe.useMemo(() => ({ show: v, hide: x }), [])
      Qe.useEffect(() => {
        w()
      }, [i?.target])
      let U = I(() => (w(), Promise.resolve())),
        L = Qe.useRef({}),
        V = Qe.useContext(yl),
        F = Qe.useMemo(
          () => ({
            registerSubPopup: (K, $e) => {
              ;((L.current[K] = $e), V?.registerSubPopup(K, $e))
            }
          }),
          [V]
        ),
        pe = i?.prefixCls
      return Qe.createElement(
        nm.Provider,
        { value: z },
        e,
        i &&
          Qe.createElement(
            yl.Provider,
            { value: F },
            Qe.createElement(
              tm,
              {
                ref: f,
                portal: Js,
                onEsc: i.onEsc,
                prefixCls: pe,
                popup: i.popup,
                className: P(i.popupClassName, _, `${pe}-unique-controlled`),
                style: i.popupStyle,
                target: i.target,
                open: r,
                keepDom: !0,
                fresh: !0,
                autoDestroy: !1,
                onVisibleChanged: p,
                ready: h,
                offsetX: g,
                offsetY: y,
                offsetR: S,
                offsetB: R,
                onAlign: w,
                onPrepare: U,
                onResize: (K) =>
                  u({ width: K.offsetWidth, height: K.offsetHeight }),
                arrowPos: { x: E, y: C },
                align: M,
                zIndex: i.zIndex,
                mask: i.mask,
                arrow: i.arrow,
                motion: i.popupMotion,
                maskMotion: i.maskMotion,
                getPopupContainer: i.getPopupContainer
              },
              Qe.createElement(nC, {
                prefixCls: pe,
                isMobile: !1,
                ready: h,
                open: r,
                align: M,
                offsetR: S,
                offsetB: R,
                offsetX: g,
                offsetY: y,
                arrowPos: { x: E, y: C },
                popupSize: c,
                motion: i.popupMotion,
                uniqueContainerClassName: P(i.uniqueContainerClassName, _),
                uniqueContainerStyle: i.uniqueContainerStyle
              })
            )
          )
      )
    },
    Jg = cw
  var rC = T(Wl())
  function uw(e = Js) {
    return Z.forwardRef((n, r) => {
      let {
          prefixCls: o = 'rc-trigger-popup',
          children: a,
          action: i = 'hover',
          showAction: l,
          hideAction: s,
          popupVisible: c,
          defaultPopupVisible: u,
          onOpenChange: m,
          afterOpenChange: f,
          onPopupVisibleChange: d,
          afterPopupVisibleChange: b,
          mouseEnterDelay: v,
          mouseLeaveDelay: x = 0.1,
          focusDelay: p,
          blurDelay: h,
          mask: g,
          maskClosable: y = !0,
          getPopupContainer: S,
          forceRender: R,
          autoDestroy: E,
          popup: C,
          popupClassName: M,
          uniqueContainerClassName: w,
          uniqueContainerStyle: _,
          popupStyle: z,
          popupPlacement: U,
          builtinPlacements: L = {},
          popupAlign: V,
          zIndex: F,
          stretch: pe,
          getPopupClassNameFromAlign: K,
          fresh: $e,
          unique: ot,
          alignPoint: ft,
          onPopupClick: ze,
          onPopupAlign: xt,
          arrow: xe,
          popupMotion: ie,
          maskMotion: Ee,
          mobile: Pe,
          ...k
        } = n,
        he = E || !1,
        De = c === void 0,
        Ze = !!Pe,
        Le = Z.useRef({}),
        at = Z.useContext(yl),
        Tn = Z.useMemo(
          () => ({
            registerSubPopup: (N, re) => {
              ;((Le.current[N] = re), at?.registerSubPopup(N, re))
            }
          }),
          [at]
        ),
        X = Z.useContext(nm),
        mt = Jo(),
        [qe, zt] = Z.useState(null),
        Et = Z.useRef(null),
        Xt = I((N) => {
          ;((Et.current = N),
            Tr(N) && qe !== N && zt(N),
            at?.registerSubPopup(mt, N))
        }),
        [We, mr] = Z.useState(null),
        dt = Z.useRef(null),
        ke = I((N) => {
          let re = Fa(N)
          Tr(re) && We !== re && (mr(re), (dt.current = re))
        }),
        ln = {},
        zr = I((N) => {
          let re = We
          return (
            re?.contains(N) ||
            ea(re)?.host === N ||
            N === re ||
            qe?.contains(N) ||
            ea(qe)?.host === N ||
            N === qe ||
            Object.values(Le.current).some((jc) => jc?.contains(N) || N === jc)
          )
        }),
        dr = xe ? { ...(xe !== !0 ? xe : {}) } : null,
        [pr, hr] = qa(u || !1, c),
        ne = pr || !1,
        gr = Z.useMemo(() => {
          let N = typeof a == 'function' ? a({ open: ne }) : a
          return Z.Children.only(N)
        }, [a, ne]),
        sn = gr?.props || {},
        An = I(() => ne),
        Fe = I((N = 0) => ({
          popup: C,
          target: We,
          delay: N,
          prefixCls: o,
          popupClassName: M,
          uniqueContainerClassName: w,
          uniqueContainerStyle: _,
          popupStyle: z,
          popupPlacement: U,
          builtinPlacements: L,
          popupAlign: V,
          zIndex: F,
          mask: g,
          maskClosable: y,
          popupMotion: ie,
          maskMotion: Ee,
          arrow: dr,
          getPopupContainer: S,
          getPopupClassNameFromAlign: K,
          id: mt,
          onEsc: On
        }))
      Ge(() => {
        X && ot && We && !De && !at && (ne ? X.show(Fe(v), An) : X.hide(x))
      }, [ne, We])
      let J = Z.useRef(ne)
      J.current = ne
      let ge = I((N) => {
          ;(0, rC.flushSync)(() => {
            ne !== N && (hr(N), m?.(N), d?.(N))
          })
        }),
        Ct = sc(),
        Ce = (N, re = 0) => {
          if (c !== void 0) {
            Ct(() => {
              ge(N)
            }, re)
            return
          }
          if (X && ot && De && !at) {
            N ? X.show(Fe(re), An) : X.hide(re)
            return
          }
          Ct(() => {
            ge(N)
          }, re)
        }
      function On({ top: N }) {
        N && Ce(!1)
      }
      let [Zn, Wn] = Z.useState(!1)
      Ge(
        (N) => {
          ;(!N || ne) && Wn(!0)
        },
        [ne]
      )
      let [Dr, ga] = Z.useState(null),
        [ya, kl] = Z.useState(null),
        So = (N) => {
          kl([N.clientX, N.clientY])
        },
        [fi, mi, di, Lr, xo, Hr, Eo, pi, hi, In, Vr] = lc(
          ne,
          qe,
          ft && ya !== null ? ya : We,
          U,
          L,
          V,
          xt,
          Ze
        ),
        [Yt, pt] = Gg(i, l, s),
        Mn = Yt.has('click'),
        _n = pt.has('click') || pt.has('contextMenu'),
        Bt = I(() => {
          Zn || Vr()
        })
      ;(Qg(ne, We, qe, Bt, () => {
        J.current && ft && _n && Ce(!1)
      }),
        Ge(() => {
          Bt()
        }, [ya, U]),
        Ge(() => {
          ne && !L?.[U] && Bt()
        }, [JSON.stringify(V)]))
      let gi = Z.useMemo(() => {
        let N = rm(L, o, In, ft)
        return P(N, K?.(In))
      }, [In, K, L, o, ft])
      Z.useImperativeHandle(r, () => ({
        nativeElement: dt.current,
        popupElement: Et.current,
        forceAlign: Bt
      }))
      let [yi, He] = Z.useState(0),
        [va, Fl] = Z.useState(0),
        Ve = () => {
          if (pe && We) {
            let N = We.getBoundingClientRect()
            ;(He(N.width), Fl(N.height))
          }
        },
        Gt = () => {
          ;(Ve(), Bt())
        },
        Ur = (N) => {
          ;(Wn(!1), Vr(), f?.(N), b?.(N))
        },
        yr = () =>
          new Promise((N) => {
            ;(Ve(), ga(() => N))
          })
      Ge(() => {
        Dr && (Vr(), Dr(), ga(null))
      }, [Dr])
      function cn(N, re, jc, rA, Y0) {
        ln[N] = (G0, ...oA) => {
          ;((!Y0 || !Y0()) && (rA?.(G0), Ce(re, jc)), sn[N]?.(G0, ...oA))
        }
      }
      let ba = Yt.has('touch'),
        Co = pt.has('touch'),
        Ro = Z.useRef(!1)
      ;((ba || Co) &&
        (ln.onTouchStart = (...N) => {
          ;((Ro.current = !0),
            J.current && Co ? Ce(!1) : !J.current && ba && Ce(!0),
            sn.onTouchStart?.(...N))
        }),
        (Mn || _n) &&
          (ln.onClick = (N, ...re) => {
            ;(J.current && _n ? Ce(!1) : !J.current && Mn && (So(N), Ce(!0)),
              sn.onClick?.(N, ...re),
              (Ro.current = !1))
          }))
      let Sa = Zg(ne, _n || Co, We, qe, g, y, zr, Ce),
        xa = Yt.has('hover'),
        un = pt.has('hover'),
        B,
        Dt,
        Rt = () => Ro.current
      if (xa) {
        let N = (re) => {
          So(re)
        }
        ;(cn('onMouseEnter', !0, v, N, Rt),
          cn('onPointerEnter', !0, v, N, Rt),
          (B = (re) => {
            ;(ne || Zn) && qe?.contains(re.target) && Ce(!0, v)
          }),
          ft &&
            (ln.onMouseMove = (re) => {
              sn.onMouseMove?.(re)
            }))
      }
      ;(un &&
        (cn('onMouseLeave', !1, x, void 0, Rt),
        cn('onPointerLeave', !1, x, void 0, Rt),
        (Dt = () => {
          Ce(!1, x)
        })),
        Yt.has('focus') && cn('onFocus', !0, p),
        pt.has('focus') && cn('onBlur', !1, h),
        Yt.has('contextMenu') &&
          (ln.onContextMenu = (N, ...re) => {
            ;(J.current && pt.has('contextMenu') ? Ce(!1) : (So(N), Ce(!0)),
              N.preventDefault(),
              sn.onContextMenu?.(N, ...re))
          }))
      let Xl = Z.useRef(!1)
      Xl.current ||= R || ne || Zn
      let Yl = { ...sn, ...ln },
        Bc = {}
      ;[
        'onContextMenu',
        'onClick',
        'onMouseDown',
        'onTouchStart',
        'onMouseEnter',
        'onMouseLeave',
        'onFocus',
        'onBlur'
      ].forEach((N) => {
        k[N] &&
          (Bc[N] = (...re) => {
            ;(Yl[N]?.(...re), k[N](...re))
          })
      })
      let Ed = { x: Hr, y: Eo }
      hl(ne, We, Gt)
      let Cd = ka(ke, ao(gr)),
        Rd = Z.cloneElement(gr, { ...Yl, ...Bc, ref: Cd })
      return Z.createElement(
        Z.Fragment,
        null,
        Rd,
        Xl.current &&
          (!X || !ot) &&
          Z.createElement(
            yl.Provider,
            { value: Tn },
            Z.createElement(tm, {
              portal: e,
              ref: Xt,
              prefixCls: o,
              popup: C,
              className: P(M, !Ze && gi),
              style: z,
              target: We,
              onMouseEnter: B,
              onMouseLeave: Dt,
              onPointerEnter: B,
              zIndex: F,
              open: ne,
              keepDom: Zn,
              fresh: $e,
              onClick: ze,
              onPointerDownCapture: Sa,
              mask: g,
              motion: ie,
              maskMotion: Ee,
              onVisibleChanged: Ur,
              onPrepare: yr,
              forceRender: R,
              autoDestroy: he,
              getPopupContainer: S,
              onEsc: On,
              align: In,
              arrow: dr,
              arrowPos: Ed,
              ready: fi,
              offsetX: mi,
              offsetY: di,
              offsetR: Lr,
              offsetB: xo,
              onAlign: Bt,
              stretch: pe,
              targetWidth: yi / pi,
              targetHeight: va / hi,
              mobile: Pe
            })
          )
      )
    })
  }
  var oC = uw(Js)
  var ar = T(O()),
    am = T(O())
  var Sl = { shiftX: 64, adjustY: 1 },
    xl = { adjustX: 1, shiftY: !0 },
    Yn = [0, 0],
    aC = {
      left: {
        points: ['cr', 'cl'],
        overflow: xl,
        offset: [-4, 0],
        targetOffset: Yn
      },
      right: {
        points: ['cl', 'cr'],
        overflow: xl,
        offset: [4, 0],
        targetOffset: Yn
      },
      top: {
        points: ['bc', 'tc'],
        overflow: Sl,
        offset: [0, -4],
        targetOffset: Yn
      },
      bottom: {
        points: ['tc', 'bc'],
        overflow: Sl,
        offset: [0, 4],
        targetOffset: Yn
      },
      topLeft: {
        points: ['bl', 'tl'],
        overflow: Sl,
        offset: [0, -4],
        targetOffset: Yn
      },
      leftTop: {
        points: ['tr', 'tl'],
        overflow: xl,
        offset: [-4, 0],
        targetOffset: Yn
      },
      topRight: {
        points: ['br', 'tr'],
        overflow: Sl,
        offset: [0, -4],
        targetOffset: Yn
      },
      rightTop: {
        points: ['tl', 'tr'],
        overflow: xl,
        offset: [4, 0],
        targetOffset: Yn
      },
      bottomRight: {
        points: ['tr', 'br'],
        overflow: Sl,
        offset: [0, 4],
        targetOffset: Yn
      },
      rightBottom: {
        points: ['bl', 'br'],
        overflow: xl,
        offset: [4, 0],
        targetOffset: Yn
      },
      bottomLeft: {
        points: ['tl', 'bl'],
        overflow: Sl,
        offset: [0, 4],
        targetOffset: Yn
      },
      leftBottom: {
        points: ['br', 'bl'],
        overflow: xl,
        offset: [-4, 0],
        targetOffset: Yn
      }
    }
  function ey() {
    return (
      (ey = Object.assign
        ? Object.assign.bind()
        : function (e) {
            for (var t = 1; t < arguments.length; t++) {
              var n = arguments[t]
              for (var r in n)
                Object.prototype.hasOwnProperty.call(n, r) && (e[r] = n[r])
            }
            return e
          }),
      ey.apply(this, arguments)
    )
  }
  var fw = ar.forwardRef((e, t) => {
      let {
          trigger: n = ['hover'],
          mouseEnterDelay: r = 0,
          mouseLeaveDelay: o = 0.1,
          prefixCls: a = 'rc-tooltip',
          children: i,
          onVisibleChange: l,
          afterVisibleChange: s,
          motion: c,
          placement: u = 'right',
          align: m = {},
          destroyOnHidden: f = !1,
          defaultVisible: d,
          getTooltipContainer: b,
          arrowContent: v,
          overlay: x,
          id: p,
          showArrow: h = !0,
          classNames: g,
          styles: y,
          ...S
        } = e,
        R = Jo(p),
        E = (0, am.useRef)(null)
      ;(0, am.useImperativeHandle)(t, () => E.current)
      let C = { ...S }
      'visible' in e && (C.popupVisible = e.visible)
      let M = ar.useMemo(() => {
          if (!h) return !1
          let _ = h === !0 ? {} : h
          return {
            ..._,
            className: P(_.className, g?.arrow),
            style: { ..._.style, ...y?.arrow },
            content: _.content ?? v
          }
        }, [h, g?.arrow, y?.arrow, v]),
        w = ({ open: _ }) => {
          let z = ar.Children.only(i)
          return ar.cloneElement(z, { 'aria-describedby': x && _ ? R : void 0 })
        }
      return ar.createElement(
        oC,
        ey(
          {
            popupClassName: g?.root,
            prefixCls: a,
            popup: ar.createElement(
              Qs,
              { key: 'content', prefixCls: a, id: R, classNames: g, styles: y },
              x
            ),
            action: n,
            builtinPlacements: aC,
            popupPlacement: u,
            ref: E,
            popupAlign: m,
            getPopupContainer: b,
            onOpenChange: l,
            afterOpenChange: s,
            popupMotion: c,
            defaultPopupVisible: d,
            autoDestroy: f,
            mouseLeaveDelay: o,
            popupStyle: y?.root,
            mouseEnterDelay: r,
            arrow: M,
            uniqueContainerClassName: g?.uniqueContainer,
            uniqueContainerStyle: y?.uniqueContainer
          },
          C
        ),
        w
      )
    }),
    iC = fw
  var lC = iC
  var w0 = T(O())
  var sa = T(O())
  var XC = T(O())
  var qt = T(O())
  var sC = T(O()),
    ir = 'RC_FORM_INTERNAL_HOOKS',
    me = () => {
      Ke(
        !1,
        'Can not find FormContext. Please make sure you wrap Field under Form.'
      )
    },
    mw = sC.createContext({
      getFieldValue: me,
      getFieldsValue: me,
      getFieldError: me,
      getFieldWarning: me,
      getFieldsError: me,
      isFieldsTouched: me,
      isFieldTouched: me,
      isFieldValidating: me,
      isFieldsValidating: me,
      resetFields: me,
      setFields: me,
      setFieldValue: me,
      setFieldsValue: me,
      validateFields: me,
      submit: me,
      getInternalHooks: () => (
        me(),
        {
          dispatch: me,
          initEntityValue: me,
          registerField: me,
          useSubscribe: me,
          setInitialValues: me,
          destroyForm: me,
          setCallbacks: me,
          registerWatch: me,
          getFields: me,
          setValidateMessages: me,
          setPreserve: me,
          getInitialValue: me
        }
      )
    }),
    lr = mw
  var cC = T(O()),
    dw = cC.createContext(null),
    aa = dw
  function mc(e) {
    return e == null ? [] : Array.isArray(e) ? e : [e]
  }
  function uC(e) {
    return e && !!e._init
  }
  function im() {
    return {
      default: 'Validation error on field %s',
      required: '%s is required',
      enum: '%s must be one of %s',
      whitespace: '%s cannot be empty',
      date: {
        format: '%s date %s is invalid for format %s',
        parse: '%s date could not be parsed, %s is invalid ',
        invalid: '%s date %s is invalid'
      },
      types: {
        string: '%s is not a %s',
        method: '%s is not a %s (function)',
        array: '%s is not an %s',
        object: '%s is not an %s',
        number: '%s is not a %s',
        date: '%s is not a %s',
        boolean: '%s is not a %s',
        integer: '%s is not an %s',
        float: '%s is not a %s',
        regexp: '%s is not a valid %s',
        email: '%s is not a valid %s',
        tel: '%s is not a valid %s',
        url: '%s is not a valid %s',
        hex: '%s is not a valid %s'
      },
      string: {
        len: '%s must be exactly %s characters',
        min: '%s must be at least %s characters',
        max: '%s cannot be longer than %s characters',
        range: '%s must be between %s and %s characters'
      },
      number: {
        len: '%s must equal %s',
        min: '%s cannot be less than %s',
        max: '%s cannot be greater than %s',
        range: '%s must be between %s and %s'
      },
      array: {
        len: '%s must be exactly %s in length',
        min: '%s cannot be less than %s in length',
        max: '%s cannot be greater than %s in length',
        range: '%s must be between %s and %s in length'
      },
      pattern: { mismatch: '%s value %s does not match pattern %s' },
      clone() {
        let e = JSON.parse(JSON.stringify(this))
        return ((e.clone = this.clone), e)
      }
    }
  }
  var lm = im()
  var pw = /%[sdj%]/g,
    mC = () => {}
  typeof process < 'u' && process.env
  function sm(e) {
    if (!e || !e.length) return null
    let t = {}
    return (
      e.forEach((n) => {
        let r = n.field
        ;((t[r] = t[r] || []), t[r].push(n))
      }),
      t
    )
  }
  function nt(e, ...t) {
    let n = 0,
      r = t.length
    return typeof e == 'function'
      ? e.apply(null, t)
      : typeof e == 'string'
        ? e.replace(pw, (a) => {
            if (a === '%%') return '%'
            if (n >= r) return a
            switch (a) {
              case '%s':
                return String(t[n++])
              case '%d':
                return Number(t[n++])
              case '%j':
                try {
                  return JSON.stringify(t[n++])
                } catch {
                  return '[Circular]'
                }
                break
              default:
                return a
            }
          })
        : e
  }
  function hw(e) {
    return (
      e === 'string' ||
      e === 'url' ||
      e === 'hex' ||
      e === 'email' ||
      e === 'date' ||
      e === 'pattern' ||
      e === 'tel'
    )
  }
  function ee(e, t) {
    return !!(
      e == null ||
      (t === 'array' && Array.isArray(e) && !e.length) ||
      (hw(t) && typeof e == 'string' && !e)
    )
  }
  function gw(e, t, n) {
    let r = [],
      o = 0,
      a = e.length
    function i(l) {
      ;(r.push(...(l || [])), o++, o === a && n(r))
    }
    e.forEach((l) => {
      t(l, i)
    })
  }
  function fC(e, t, n) {
    let r = 0,
      o = e.length
    function a(i) {
      if (i && i.length) {
        n(i)
        return
      }
      let l = r
      ;((r = r + 1), l < o ? t(e[l], a) : n([]))
    }
    a([])
  }
  function yw(e) {
    let t = []
    return (
      Object.keys(e).forEach((n) => {
        t.push(...(e[n] || []))
      }),
      t
    )
  }
  var cm = class extends Error {
    errors
    fields
    constructor(t, n) {
      ;(super('Async Validation Error'), (this.errors = t), (this.fields = n))
    }
  }
  function dC(e, t, n, r, o) {
    if (t.first) {
      let m = new Promise((f, d) => {
        let b = (x) => (r(x), x.length ? d(new cm(x, sm(x))) : f(o)),
          v = yw(e)
        fC(v, n, b)
      })
      return (m.catch((f) => f), m)
    }
    let a = t.firstFields === !0 ? Object.keys(e) : t.firstFields || [],
      i = Object.keys(e),
      l = i.length,
      s = 0,
      c = [],
      u = new Promise((m, f) => {
        let d = (b) => {
          if ((c.push.apply(c, b), s++, s === l))
            return (r(c), c.length ? f(new cm(c, sm(c))) : m(o))
        }
        ;(i.length || (r(c), m(o)),
          i.forEach((b) => {
            let v = e[b]
            a.indexOf(b) !== -1 ? fC(v, n, d) : gw(v, n, d)
          }))
      })
    return (u.catch((m) => m), u)
  }
  function vw(e) {
    return !!(e && e.message !== void 0)
  }
  function bw(e, t) {
    let n = e
    for (let r = 0; r < t.length; r++) {
      if (n == null) return n
      n = n[t[r]]
    }
    return n
  }
  function ty(e, t) {
    return (n) => {
      let r
      return (
        e.fullFields
          ? (r = bw(t, e.fullFields))
          : (r = t[n.field || e.fullField]),
        vw(n)
          ? ((n.field = n.field || e.fullField), (n.fieldValue = r), n)
          : {
              message: typeof n == 'function' ? n() : n,
              fieldValue: r,
              field: n.field || e.fullField
            }
      )
    }
  }
  function ny(e, t) {
    if (t) {
      for (let n in t)
        if (t.hasOwnProperty(n)) {
          let r = t[n]
          typeof r == 'object' && typeof e[n] == 'object'
            ? (e[n] = { ...e[n], ...r })
            : (e[n] = r)
        }
    }
    return e
  }
  var El = 'enum',
    Sw = (e, t, n, r, o) => {
      ;((e[El] = Array.isArray(e[El]) ? e[El] : []),
        e[El].indexOf(t) === -1 &&
          r.push(nt(o.messages[El], e.fullField, e[El].join(', '))))
    },
    pC = Sw
  var xw = (e, t, n, r, o) => {
      e.pattern &&
        (e.pattern instanceof RegExp
          ? ((e.pattern.lastIndex = 0),
            e.pattern.test(t) ||
              r.push(
                nt(o.messages.pattern.mismatch, e.fullField, t, e.pattern)
              ))
          : typeof e.pattern == 'string' &&
            (new RegExp(e.pattern).test(t) ||
              r.push(
                nt(o.messages.pattern.mismatch, e.fullField, t, e.pattern)
              )))
    },
    hC = xw
  var Ew = (e, t, n, r, o) => {
      let a = typeof e.len == 'number',
        i = typeof e.min == 'number',
        l = typeof e.max == 'number',
        s = /[\uD800-\uDBFF][\uDC00-\uDFFF]/g,
        c = t,
        u = null,
        m = typeof t == 'number',
        f = typeof t == 'string',
        d = Array.isArray(t)
      if ((m ? (u = 'number') : f ? (u = 'string') : d && (u = 'array'), !u))
        return !1
      ;(d && (c = t.length),
        f && (c = t.replace(s, '_').length),
        a
          ? c !== e.len && r.push(nt(o.messages[u].len, e.fullField, e.len))
          : i && !l && c < e.min
            ? r.push(nt(o.messages[u].min, e.fullField, e.min))
            : l && !i && c > e.max
              ? r.push(nt(o.messages[u].max, e.fullField, e.max))
              : i &&
                l &&
                (c < e.min || c > e.max) &&
                r.push(nt(o.messages[u].range, e.fullField, e.min, e.max)))
    },
    gC = Ew
  var Cw = (e, t, n, r, o, a) => {
      e.required &&
        (!n.hasOwnProperty(e.field) || ee(t, a || e.type)) &&
        r.push(nt(o.messages.required, e.fullField))
    },
    um = Cw
  var fm,
    yC = () => {
      if (fm) return fm
      let e = '[a-fA-F\\d:]',
        t = (S) =>
          S && S.includeBoundaries
            ? `(?:(?<=\\s|^)(?=${e})|(?<=${e})(?=\\s|$))`
            : '',
        n =
          '(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]\\d|\\d)(?:\\.(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]\\d|\\d)){3}',
        r = '[a-fA-F\\d]{1,4}',
        i = `(?:${[`(?:${r}:){7}(?:${r}|:)`, `(?:${r}:){6}(?:${n}|:${r}|:)`, `(?:${r}:){5}(?::${n}|(?::${r}){1,2}|:)`, `(?:${r}:){4}(?:(?::${r}){0,1}:${n}|(?::${r}){1,3}|:)`, `(?:${r}:){3}(?:(?::${r}){0,2}:${n}|(?::${r}){1,4}|:)`, `(?:${r}:){2}(?:(?::${r}){0,3}:${n}|(?::${r}){1,5}|:)`, `(?:${r}:){1}(?:(?::${r}){0,4}:${n}|(?::${r}){1,6}|:)`, `(?::(?:(?::${r}){0,5}:${n}|(?::${r}){1,7}|:))`].join('|')})(?:%[0-9a-zA-Z]{1,})?`,
        l = new RegExp(`(?:^${n}$)|(?:^${i}$)`),
        s = new RegExp(`^${n}$`),
        c = new RegExp(`^${i}$`),
        u = (S) =>
          S && S.exact
            ? l
            : new RegExp(`(?:${t(S)}${n}${t(S)})|(?:${t(S)}${i}${t(S)})`, 'g')
      ;((u.v4 = (S) =>
        S && S.exact ? s : new RegExp(`${t(S)}${n}${t(S)}`, 'g')),
        (u.v6 = (S) =>
          S && S.exact ? c : new RegExp(`${t(S)}${i}${t(S)}`, 'g')))
      let m = '(?:(?:[a-z]+:)?//)',
        f = '(?:\\S+(?::\\S*)?@)?',
        d = u.v4().source,
        b = u.v6().source,
        y = `(?:${m}|www\\.)${f}(?:localhost|${d}|${b}|(?:(?:[a-z\\u00a1-\\uffff0-9][-_]*)*[a-z\\u00a1-\\uffff0-9]+)(?:\\.(?:[a-z\\u00a1-\\uffff0-9]-*)*[a-z\\u00a1-\\uffff0-9]+)*(?:\\.(?:[a-z\\u00a1-\\uffff]{2,})))(?::\\d{2,5})?(?:[/?#][^\\s"]*)?`
      return ((fm = new RegExp(`(?:^${y}$)`, 'i')), fm)
    }
  var ry = {
      email:
        /^(([^<>()\[\]\\.,;:\s@"]+(\.[^<>()\[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9\u00A0-\uD7FF\uF900-\uFDCF\uFDF0-\uFFEF]+\.)+[a-zA-Z\u00A0-\uD7FF\uF900-\uFDCF\uFDF0-\uFFEF]{2,}))$/,
      tel: /^(\+[0-9]{1,3}[-\s\u2011]?)?(\([0-9]{1,4}\)[-\s\u2011]?)?([0-9]+[-\s\u2011]?)*[0-9]+$/,
      hex: /^#?([a-f0-9]{6}|[a-f0-9]{3})$/i
    },
    dc = {
      integer(e) {
        return dc.number(e) && parseInt(e, 10) === e
      },
      float(e) {
        return dc.number(e) && !dc.integer(e)
      },
      array(e) {
        return Array.isArray(e)
      },
      regexp(e) {
        if (e instanceof RegExp) return !0
        try {
          return !!new RegExp(e)
        } catch {
          return !1
        }
      },
      date(e) {
        return (
          typeof e.getTime == 'function' &&
          typeof e.getMonth == 'function' &&
          typeof e.getYear == 'function' &&
          !isNaN(e.getTime())
        )
      },
      number(e) {
        return isNaN(e) ? !1 : typeof e == 'number'
      },
      object(e) {
        return typeof e == 'object' && !dc.array(e)
      },
      method(e) {
        return typeof e == 'function'
      },
      email(e) {
        return typeof e == 'string' && e.length <= 320 && !!e.match(ry.email)
      },
      tel(e) {
        return typeof e == 'string' && e.length <= 32 && !!e.match(ry.tel)
      },
      url(e) {
        return typeof e == 'string' && e.length <= 2048 && !!e.match(yC())
      },
      hex(e) {
        return typeof e == 'string' && !!e.match(ry.hex)
      }
    },
    Rw = (e, t, n, r, o) => {
      if (e.required && t === void 0) {
        um(e, t, n, r, o)
        return
      }
      let a = [
          'integer',
          'float',
          'array',
          'regexp',
          'object',
          'method',
          'email',
          'tel',
          'number',
          'date',
          'url',
          'hex'
        ],
        i = e.type
      a.indexOf(i) > -1
        ? dc[i](t) || r.push(nt(o.messages.types[i], e.fullField, e.type))
        : i &&
          typeof t !== e.type &&
          r.push(nt(o.messages.types[i], e.fullField, e.type))
    },
    vC = Rw
  var Tw = (e, t, n, r, o) => {
      ;(/^\s+$/.test(t) || t === '') &&
        r.push(nt(o.messages.whitespace, e.fullField))
    },
    bC = Tw
  var D = {
    required: um,
    whitespace: bC,
    type: vC,
    range: gC,
    enum: pC,
    pattern: hC
  }
  var Aw = (e, t, n, r, o) => {
      let a = []
      if (e.required || (!e.required && r.hasOwnProperty(e.field))) {
        if (ee(t) && !e.required) return n()
        D.required(e, t, r, a, o)
      }
      n(a)
    },
    SC = Aw
  var Ow = (e, t, n, r, o) => {
      let a = []
      if (e.required || (!e.required && r.hasOwnProperty(e.field))) {
        if (t == null && !e.required) return n()
        ;(D.required(e, t, r, a, o, 'array'),
          t != null && (D.type(e, t, r, a, o), D.range(e, t, r, a, o)))
      }
      n(a)
    },
    xC = Ow
  var Mw = (e, t, n, r, o) => {
      let a = []
      if (e.required || (!e.required && r.hasOwnProperty(e.field))) {
        if (ee(t) && !e.required) return n()
        ;(D.required(e, t, r, a, o), t !== void 0 && D.type(e, t, r, a, o))
      }
      n(a)
    },
    EC = Mw
  var _w = (e, t, n, r, o) => {
      let a = []
      if (e.required || (!e.required && r.hasOwnProperty(e.field))) {
        if (ee(t, 'date') && !e.required) return n()
        if ((D.required(e, t, r, a, o), !ee(t, 'date'))) {
          let l
          ;(t instanceof Date ? (l = t) : (l = new Date(t)),
            D.type(e, l, r, a, o),
            l && D.range(e, l.getTime(), r, a, o))
        }
      }
      n(a)
    },
    CC = _w
  var ww = 'enum',
    Nw = (e, t, n, r, o) => {
      let a = []
      if (e.required || (!e.required && r.hasOwnProperty(e.field))) {
        if (ee(t) && !e.required) return n()
        ;(D.required(e, t, r, a, o), t !== void 0 && D[ww](e, t, r, a, o))
      }
      n(a)
    },
    RC = Nw
  var zw = (e, t, n, r, o) => {
      let a = []
      if (e.required || (!e.required && r.hasOwnProperty(e.field))) {
        if (ee(t) && !e.required) return n()
        ;(D.required(e, t, r, a, o),
          t !== void 0 && (D.type(e, t, r, a, o), D.range(e, t, r, a, o)))
      }
      n(a)
    },
    TC = zw
  var Dw = (e, t, n, r, o) => {
      let a = []
      if (e.required || (!e.required && r.hasOwnProperty(e.field))) {
        if (ee(t) && !e.required) return n()
        ;(D.required(e, t, r, a, o),
          t !== void 0 && (D.type(e, t, r, a, o), D.range(e, t, r, a, o)))
      }
      n(a)
    },
    AC = Dw
  var Lw = (e, t, n, r, o) => {
      let a = []
      if (e.required || (!e.required && r.hasOwnProperty(e.field))) {
        if (ee(t) && !e.required) return n()
        ;(D.required(e, t, r, a, o), t !== void 0 && D.type(e, t, r, a, o))
      }
      n(a)
    },
    OC = Lw
  var Hw = (e, t, n, r, o) => {
      let a = []
      if (e.required || (!e.required && r.hasOwnProperty(e.field))) {
        if ((t === '' && (t = void 0), ee(t) && !e.required)) return n()
        ;(D.required(e, t, r, a, o),
          t !== void 0 && (D.type(e, t, r, a, o), D.range(e, t, r, a, o)))
      }
      n(a)
    },
    MC = Hw
  var Vw = (e, t, n, r, o) => {
      let a = []
      if (e.required || (!e.required && r.hasOwnProperty(e.field))) {
        if (ee(t) && !e.required) return n()
        ;(D.required(e, t, r, a, o), t !== void 0 && D.type(e, t, r, a, o))
      }
      n(a)
    },
    _C = Vw
  var Uw = (e, t, n, r, o) => {
      let a = []
      if (e.required || (!e.required && r.hasOwnProperty(e.field))) {
        if (ee(t, 'string') && !e.required) return n()
        ;(D.required(e, t, r, a, o),
          ee(t, 'string') || D.pattern(e, t, r, a, o))
      }
      n(a)
    },
    wC = Uw
  var Bw = (e, t, n, r, o) => {
      let a = []
      if (e.required || (!e.required && r.hasOwnProperty(e.field))) {
        if (ee(t) && !e.required) return n()
        ;(D.required(e, t, r, a, o), ee(t) || D.type(e, t, r, a, o))
      }
      n(a)
    },
    NC = Bw
  var jw = (e, t, n, r, o) => {
      let a = [],
        i = Array.isArray(t) ? 'array' : typeof t
      ;(D.required(e, t, r, a, o, i), n(a))
    },
    zC = jw
  var $w = (e, t, n, r, o) => {
      let a = []
      if (e.required || (!e.required && r.hasOwnProperty(e.field))) {
        if (ee(t, 'string') && !e.required) return n()
        ;(D.required(e, t, r, a, o, 'string'),
          ee(t, 'string') ||
            (D.type(e, t, r, a, o),
            D.range(e, t, r, a, o),
            D.pattern(e, t, r, a, o),
            e.whitespace === !0 && D.whitespace(e, t, r, a, o)))
      }
      n(a)
    },
    DC = $w
  var Pw = (e, t, n, r, o) => {
      let a = e.type,
        i = []
      if (e.required || (!e.required && r.hasOwnProperty(e.field))) {
        if (ee(t, a) && !e.required) return n()
        ;(D.required(e, t, r, i, o, a), ee(t, a) || D.type(e, t, r, i, o))
      }
      n(i)
    },
    pc = Pw
  var Cl = {
    string: DC,
    method: OC,
    number: MC,
    boolean: EC,
    regexp: NC,
    integer: AC,
    float: TC,
    array: xC,
    object: _C,
    enum: RC,
    pattern: wC,
    date: CC,
    url: pc,
    hex: pc,
    email: pc,
    tel: pc,
    required: zC,
    any: SC
  }
  var oy = class e {
      static register = function (n, r) {
        if (typeof r != 'function')
          throw new Error(
            'Cannot register a validator by type, validator is not a function'
          )
        Cl[n] = r
      }
      static warning = mC
      static messages = lm
      static validators = Cl
      rules = null
      _messages = lm
      constructor(t) {
        this.define(t)
      }
      define(t) {
        if (!t) throw new Error('Cannot configure a schema with no rules')
        if (typeof t != 'object' || Array.isArray(t))
          throw new Error('Rules must be an object')
        ;((this.rules = {}),
          Object.keys(t).forEach((n) => {
            let r = t[n]
            this.rules[n] = Array.isArray(r) ? r : [r]
          }))
      }
      messages(t) {
        return (t && (this._messages = ny(im(), t)), this._messages)
      }
      validate(t, n = {}, r = () => {}) {
        let o = t,
          a = n,
          i = r
        if (
          (typeof a == 'function' && ((i = a), (a = {})),
          !this.rules || Object.keys(this.rules).length === 0)
        )
          return (i && i(null, o), Promise.resolve(o))
        function l(m) {
          let f = [],
            d = {}
          function b(v) {
            Array.isArray(v) ? (f = f.concat(...v)) : f.push(v)
          }
          for (let v = 0; v < m.length; v++) b(m[v])
          f.length ? ((d = sm(f)), i(f, d)) : i(null, o)
        }
        if (a.messages) {
          let m = this.messages()
          ;(m === lm && (m = im()), ny(m, a.messages), (a.messages = m))
        } else a.messages = this.messages()
        let s = {}
        ;(a.keys || Object.keys(this.rules)).forEach((m) => {
          let f = this.rules[m],
            d = o[m]
          f.forEach((b) => {
            let v = b
            ;(typeof v.transform == 'function' &&
              (o === t && (o = { ...o }),
              (d = o[m] = v.transform(d)),
              d != null &&
                (v.type = v.type || (Array.isArray(d) ? 'array' : typeof d))),
              typeof v == 'function' ? (v = { validator: v }) : (v = { ...v }),
              (v.validator = this.getValidationMethod(v)),
              v.validator &&
                ((v.field = m),
                (v.fullField = v.fullField || m),
                (v.type = this.getType(v)),
                (s[m] = s[m] || []),
                s[m].push({ rule: v, value: d, source: o, field: m })))
          })
        })
        let u = {}
        return dC(
          s,
          a,
          (m, f) => {
            let d = m.rule,
              b =
                (d.type === 'object' || d.type === 'array') &&
                (typeof d.fields == 'object' ||
                  typeof d.defaultField == 'object')
            ;((b = b && (d.required || (!d.required && m.value))),
              (d.field = m.field))
            function v(h, g) {
              return {
                ...g,
                fullField: `${d.fullField}.${h}`,
                fullFields: d.fullFields ? [...d.fullFields, h] : [h]
              }
            }
            function x(h = []) {
              let g = Array.isArray(h) ? h : [h]
              ;(!a.suppressWarning &&
                g.length &&
                e.warning('async-validator:', g),
                g.length &&
                  d.message !== void 0 &&
                  d.message !== null &&
                  (g = [].concat(d.message)))
              let y = g.map(ty(d, o))
              if (a.first && y.length) return ((u[d.field] = 1), f(y))
              if (!b) f(y)
              else {
                if (d.required && !m.value)
                  return (
                    d.message !== void 0
                      ? (y = [].concat(d.message).map(ty(d, o)))
                      : a.error &&
                        (y = [a.error(d, nt(a.messages.required, d.field))]),
                    f(y)
                  )
                let S = {}
                ;(d.defaultField &&
                  Object.keys(m.value).map((C) => {
                    S[C] = d.defaultField
                  }),
                  (S = { ...S, ...m.rule.fields }))
                let R = {}
                Object.keys(S).forEach((C) => {
                  let M = S[C],
                    w = Array.isArray(M) ? M : [M]
                  R[C] = w.map(v.bind(null, C))
                })
                let E = new e(R)
                ;(E.messages(a.messages),
                  m.rule.options &&
                    ((m.rule.options.messages = a.messages),
                    (m.rule.options.error = a.error)),
                  E.validate(m.value, m.rule.options || a, (C) => {
                    let M = []
                    ;(y && y.length && M.push(...y),
                      C && C.length && M.push(...C),
                      f(M.length ? M : null))
                  }))
              }
            }
            let p
            if (d.asyncValidator)
              p = d.asyncValidator(d, m.value, x, m.source, a)
            else if (d.validator) {
              try {
                p = d.validator(d, m.value, x, m.source, a)
              } catch (h) {
                ;(console.error?.(h),
                  a.suppressValidatorError ||
                    setTimeout(() => {
                      throw h
                    }, 0),
                  x(h.message))
              }
              p === !0
                ? x()
                : p === !1
                  ? x(
                      typeof d.message == 'function'
                        ? d.message(d.fullField || d.field)
                        : d.message || `${d.fullField || d.field} fails`
                    )
                  : p instanceof Array
                    ? x(p)
                    : p instanceof Error && x(p.message)
            }
            p &&
              p.then &&
              p.then(
                () => x(),
                (h) => x(h)
              )
          },
          (m) => {
            l(m)
          },
          o
        )
      }
      getType(t) {
        if (
          (t.type === void 0 &&
            t.pattern instanceof RegExp &&
            (t.type = 'pattern'),
          typeof t.validator != 'function' &&
            t.type &&
            !Cl.hasOwnProperty(t.type))
        )
          throw new Error(nt('Unknown rule type %s', t.type))
        return t.type || 'string'
      }
      getValidationMethod(t) {
        if (typeof t.validator == 'function') return t.validator
        let n = Object.keys(t),
          r = n.indexOf('message')
        return (
          r !== -1 && n.splice(r, 1),
          n.length === 1 && n[0] === 'required'
            ? Cl.required
            : Cl[this.getType(t)] || void 0
        )
      }
    },
    LC = oy
  var dm = T(O())
  var on = "'${name}' is not a valid ${type}",
    mm = {
      default: "Validation error on field '${name}'",
      required: "'${name}' is required",
      enum: "'${name}' must be one of [${enum}]",
      whitespace: "'${name}' cannot be empty",
      date: {
        format: "'${name}' is invalid for format date",
        parse: "'${name}' could not be parsed as date",
        invalid: "'${name}' is invalid date"
      },
      types: {
        string: on,
        method: on,
        array: on,
        object: on,
        number: on,
        date: on,
        boolean: on,
        integer: on,
        float: on,
        regexp: on,
        email: on,
        tel: on,
        url: on,
        hex: on
      },
      string: {
        len: "'${name}' must be exactly ${len} characters",
        min: "'${name}' must be at least ${min} characters",
        max: "'${name}' cannot be longer than ${max} characters",
        range: "'${name}' must be between ${min} and ${max} characters"
      },
      number: {
        len: "'${name}' must equal ${len}",
        min: "'${name}' cannot be less than ${min}",
        max: "'${name}' cannot be greater than ${max}",
        range: "'${name}' must be between ${min} and ${max}"
      },
      array: {
        len: "'${name}' must be exactly ${len} in length",
        min: "'${name}' cannot be less than ${min} in length",
        max: "'${name}' cannot be greater than ${max} in length",
        range: "'${name}' must be between ${min} and ${max} in length"
      },
      pattern: { mismatch: "'${name}' does not match pattern ${pattern}" }
    }
  var HC = LC
  function qw(e, t) {
    return e.replace(/\\?\$\{\w+\}/g, (n) => {
      if (n.startsWith('\\')) return n.slice(1)
      let r = n.slice(2, -1)
      return t[r]
    })
  }
  var VC = 'CODE_LOGIC_ERROR'
  async function ay(e, t, n, r, o) {
    let a = { ...n }
    if ((delete a.ruleIndex, (HC.warning = () => {}), a.validator)) {
      let f = a.validator
      a.validator = (...d) => {
        try {
          return f(...d)
        } catch (b) {
          return (console.error(b), Promise.reject(VC))
        }
      }
    }
    let i = null
    a &&
      a.type === 'array' &&
      a.defaultField &&
      ((i = a.defaultField), delete a.defaultField)
    let l = new HC({ [e]: [a] }),
      s = Ar(mm, r.validateMessages)
    l.messages(s)
    let c = []
    try {
      await Promise.resolve(l.validate({ [e]: t }, { ...r }))
    } catch (f) {
      f.errors &&
        (c = f.errors.map(({ message: d }, b) => {
          let v = d === VC ? s.default : d
          return dm.isValidElement(v)
            ? dm.cloneElement(v, { key: `error_${b}` })
            : v
        }))
    }
    if (!c.length && i && Array.isArray(t) && t.length > 0)
      return (
        await Promise.all(t.map((d, b) => ay(`${e}.${b}`, d, i, r, o)))
      ).reduce((d, b) => [...d, ...b], [])
    let u = { ...n, name: e, enum: (n.enum || []).join(', '), ...o }
    return c.map((f) => (typeof f == 'string' ? qw(f, u) : f))
  }
  function UC(e, t, n, r, o, a) {
    let i = e.join('.'),
      l = n
        .map((c, u) => {
          let m = c.validator,
            f = { ...c, ruleIndex: u }
          return (
            m &&
              (f.validator = (d, b, v) => {
                let x = !1,
                  h = m(d, b, (...g) => {
                    Promise.resolve().then(() => {
                      ;(Ke(
                        !x,
                        'Your validator function has already return a promise. `callback` will be ignored.'
                      ),
                        x || v(...g))
                    })
                  })
                ;((x =
                  h &&
                  typeof h.then == 'function' &&
                  typeof h.catch == 'function'),
                  Ke(
                    x,
                    '`callback` is deprecated. Please return a promise instead.'
                  ),
                  x &&
                    h
                      .then(() => {
                        v()
                      })
                      .catch((g) => {
                        v(g || ' ')
                      }))
              }),
            f
          )
        })
        .sort(
          (
            { warningOnly: c, ruleIndex: u },
            { warningOnly: m, ruleIndex: f }
          ) => (!!c == !!m ? u - f : c ? 1 : -1)
        ),
      s
    if (o === !0)
      s = new Promise(async (c, u) => {
        for (let m = 0; m < l.length; m += 1) {
          let f = l[m],
            d = await ay(i, t, f, r, a)
          if (d.length) {
            u([{ errors: d, rule: f }])
            return
          }
        }
        c([])
      })
    else {
      let c = l.map((u) =>
        ay(i, t, u, r, a).then((m) => ({ errors: m, rule: u }))
      )
      s = (o ? Fw(c) : kw(c)).then((u) => Promise.reject(u))
    }
    return (s.catch((c) => c), s)
  }
  async function kw(e) {
    return Promise.all(e).then((t) => [].concat(...t))
  }
  async function Fw(e) {
    let t = 0
    return new Promise((n) => {
      e.forEach((r) => {
        r.then((o) => {
          ;(o.errors.length && n([o]), (t += 1), t === e.length && n([]))
        })
      })
    })
  }
  function Se(e) {
    return mc(e)
  }
  function iy(e, t) {
    let n = {}
    return (
      t.forEach((r) => {
        let o = st(e, r)
        n = wt(n, r, o)
      }),
      n
    )
  }
  function ia(e, t, n = !1) {
    return e && e.some((r) => Rl(t, r, n))
  }
  function Rl(e, t, n = !1) {
    return !e || !t || (!n && e.length !== t.length)
      ? !1
      : t.every((r, o) => e[o] === r)
  }
  function BC(e, t) {
    if (e === t) return !0
    if (
      (!e && t) ||
      (e && !t) ||
      !e ||
      !t ||
      typeof e != 'object' ||
      typeof t != 'object'
    )
      return !1
    let n = Object.keys(e),
      r = Object.keys(t)
    return [...new Set([...n, ...r])].every((a) => {
      let i = e[a],
        l = t[a]
      return typeof i == 'function' && typeof l == 'function' ? !0 : i === l
    })
  }
  function jC(e, ...t) {
    let n = t[0]
    return n && n.target && typeof n.target == 'object' && e in n.target
      ? n.target[e]
      : n
  }
  function ly(e, t, n) {
    let { length: r } = e
    if (t < 0 || t >= r || n < 0 || n >= r) return e
    let o = e[t],
      a = t - n
    return a > 0
      ? [...e.slice(0, n), o, ...e.slice(n, t), ...e.slice(t + 1, r)]
      : a < 0
        ? [...e.slice(0, t), ...e.slice(t + 1, n + 1), o, ...e.slice(n + 1, r)]
        : e
  }
  var sy = (e) => {
      let t = new MessageChannel()
      ;((t.port1.onmessage = e), t.port2.postMessage(null))
    },
    hc = class {
      namePathList = []
      taskId = 0
      watcherList = new Set()
      form
      constructor(t) {
        this.form = t
      }
      register(t) {
        return (
          this.watcherList.add(t),
          () => {
            this.watcherList.delete(t)
          }
        )
      }
      notify(t) {
        ;(t.forEach((n) => {
          this.namePathList.every((r) => !Rl(r, n)) && this.namePathList.push(n)
        }),
          this.doBatch())
      }
      doBatch() {
        this.taskId += 1
        let t = this.taskId
        sy(() => {
          if (t === this.taskId && this.watcherList.size) {
            let n = this.form.getForm(),
              r = n.getFieldsValue(),
              o = n.getFieldsValue(!0)
            ;(this.watcherList.forEach((a) => {
              a(r, o, this.namePathList)
            }),
              (this.namePathList = []))
          }
        })
      }
    }
  async function cy() {
    return new Promise((e) => {
      sy(() => {
        pl(() => {
          e()
        })
      })
    })
  }
  function fy() {
    return (
      (fy = Object.assign
        ? Object.assign.bind()
        : function (e) {
            for (var t = 1; t < arguments.length; t++) {
              var n = arguments[t]
              for (var r in n)
                Object.prototype.hasOwnProperty.call(n, r) && (e[r] = n[r])
            }
            return e
          }),
      fy.apply(this, arguments)
    )
  }
  var Wa = [],
    gc = []
  function uy(e, t, n, r, o, a) {
    return typeof e == 'function'
      ? e(t, n, 'source' in a ? { source: a.source } : {})
      : r !== o
  }
  var my = class extends qt.PureComponent {
    static contextType = lr
    state = { resetCount: 0 }
    cancelRegisterFunc = null
    mounted = !1
    touched = !1
    dirty = !1
    validatePromise
    prevValidating
    errors = Wa
    warnings = gc
    constructor(t) {
      if ((super(t), t.fieldContext)) {
        let { getInternalHooks: n } = t.fieldContext,
          { initEntityValue: r } = n(ir)
        r(this)
      }
    }
    componentDidMount() {
      let { shouldUpdate: t, fieldContext: n } = this.props
      if (((this.mounted = !0), n)) {
        let { getInternalHooks: r } = n,
          { registerField: o } = r(ir)
        this.cancelRegisterFunc = o(this)
      }
      t === !0 && this.reRender()
    }
    componentWillUnmount() {
      ;(this.cancelRegister(), this.triggerMetaEvent(!0), (this.mounted = !1))
    }
    cancelRegister = () => {
      let { preserve: t, isListField: n, name: r } = this.props
      ;(this.cancelRegisterFunc && this.cancelRegisterFunc(n, t, Se(r)),
        (this.cancelRegisterFunc = null))
    }
    getNamePath = () => {
      let { name: t, fieldContext: n } = this.props,
        { prefixName: r = [] } = n
      return t !== void 0 ? [...r, ...t] : []
    }
    getRules = () => {
      let { rules: t = [], fieldContext: n } = this.props
      return t.map((r) => (typeof r == 'function' ? r(n) : r))
    }
    reRender() {
      this.mounted && this.forceUpdate()
    }
    refresh = () => {
      this.mounted &&
        this.setState(({ resetCount: t }) => ({ resetCount: t + 1 }))
    }
    metaCache = null
    triggerMetaEvent = (t) => {
      let { onMetaChange: n } = this.props
      if (n) {
        let r = { ...this.getMeta(), destroy: t }
        ;(Xa(this.metaCache, r) || n(r), (this.metaCache = r))
      } else this.metaCache = null
    }
    onStoreChange = (t, n, r) => {
      let { shouldUpdate: o, dependencies: a = [], onReset: i } = this.props,
        { store: l } = r,
        s = this.getNamePath(),
        c = this.getValue(t),
        u = this.getValue(l),
        m = n && ia(n, s)
      switch (
        (r.type === 'valueUpdate' &&
          r.source === 'external' &&
          !Xa(c, u) &&
          ((this.touched = !0),
          (this.dirty = !0),
          (this.validatePromise = null),
          (this.errors = Wa),
          (this.warnings = gc),
          this.triggerMetaEvent()),
        r.type)
      ) {
        case 'reset':
          if (!n || m) {
            ;((this.touched = !1),
              (this.dirty = !1),
              (this.validatePromise = void 0),
              (this.errors = Wa),
              (this.warnings = gc),
              this.triggerMetaEvent(),
              i?.(),
              this.refresh())
            return
          }
          break
        case 'remove': {
          if (o && uy(o, t, l, c, u, r)) {
            this.reRender()
            return
          }
          break
        }
        case 'setField': {
          let { data: f } = r
          if (m) {
            ;('touched' in f && (this.touched = f.touched),
              'validating' in f &&
                !('originRCField' in f) &&
                (this.validatePromise = f.validating
                  ? Promise.resolve([])
                  : null),
              'errors' in f && (this.errors = f.errors || Wa),
              'warnings' in f && (this.warnings = f.warnings || gc),
              (this.dirty = !0),
              this.triggerMetaEvent(),
              this.reRender())
            return
          } else if ('value' in f && ia(n, s, !0)) {
            this.reRender()
            return
          }
          if (o && !s.length && uy(o, t, l, c, u, r)) {
            this.reRender()
            return
          }
          break
        }
        case 'dependenciesUpdate': {
          if (a.map(Se).some((d) => ia(r.relatedFields, d))) {
            this.reRender()
            return
          }
          break
        }
        default:
          if (m || ((!a.length || s.length || o) && uy(o, t, l, c, u, r))) {
            this.reRender()
            return
          }
          break
      }
      o === !0 && this.reRender()
    }
    validateRules = (t) => {
      let n = this.getNamePath(),
        r = this.getValue(),
        { triggerName: o, validateOnly: a = !1, delayFrame: i } = t || {},
        l = Promise.resolve().then(async () => {
          if (!this.mounted) return []
          let {
            validateFirst: s = !1,
            messageVariables: c,
            validateDebounce: u
          } = this.props
          i && (await cy())
          let m = this.getRules()
          if (
            (o &&
              (m = m
                .filter((d) => d)
                .filter((d) => {
                  let { validateTrigger: b } = d
                  return b ? mc(b).includes(o) : !0
                })),
            u &&
              o &&
              (await new Promise((d) => {
                setTimeout(d, u)
              }),
              this.validatePromise !== l))
          )
            return []
          let f = UC(n, r, m, t, s, c)
          return (
            f
              .catch((d) => d)
              .then((d = Wa) => {
                if (this.validatePromise === l) {
                  this.validatePromise = null
                  let b = [],
                    v = []
                  ;(d.forEach?.(
                    ({ rule: { warningOnly: x }, errors: p = Wa }) => {
                      x ? v.push(...p) : b.push(...p)
                    }
                  ),
                    (this.errors = b),
                    (this.warnings = v),
                    this.triggerMetaEvent(),
                    this.reRender())
                }
              }),
            f
          )
        })
      return (
        a ||
          ((this.validatePromise = l),
          (this.dirty = !0),
          (this.errors = Wa),
          (this.warnings = gc),
          this.triggerMetaEvent(),
          this.reRender()),
        l
      )
    }
    isFieldValidating = () => !!this.validatePromise
    isFieldTouched = () => this.touched
    isFieldDirty = () => {
      if (this.dirty || this.props.initialValue !== void 0) return !0
      let { fieldContext: t } = this.props,
        { getInitialValue: n } = t.getInternalHooks(ir)
      return n(this.getNamePath()) !== void 0
    }
    getErrors = () => this.errors
    getWarnings = () => this.warnings
    isListField = () => this.props.isListField
    isList = () => this.props.isList
    isPreserve = () => this.props.preserve
    getMeta = () => (
      (this.prevValidating = this.isFieldValidating()),
      {
        touched: this.isFieldTouched(),
        validating: this.prevValidating,
        errors: this.errors,
        warnings: this.warnings,
        name: this.getNamePath(),
        validated: this.validatePromise === null
      }
    )
    getOnlyChild = (t) => {
      if (typeof t == 'function') {
        let r = this.getMeta()
        return {
          ...this.getOnlyChild(
            t(this.getControlled(), r, this.props.fieldContext)
          ),
          isFunction: !0
        }
      }
      let n = io(t)
      return n.length !== 1 || !qt.isValidElement(n[0])
        ? { child: n, isFunction: !1 }
        : { child: n[0], isFunction: !1 }
    }
    getValue = (t) => {
      let { getFieldsValue: n } = this.props.fieldContext,
        r = this.getNamePath()
      return st(t || n(!0), r)
    }
    getControlled = (t = {}) => {
      let {
          name: n,
          trigger: r = 'onChange',
          validateTrigger: o,
          getValueFromEvent: a,
          normalize: i,
          valuePropName: l = 'value',
          getValueProps: s,
          fieldContext: c
        } = this.props,
        u = o !== void 0 ? o : c.validateTrigger,
        m = this.getNamePath(),
        { getInternalHooks: f, getFieldsValue: d } = c,
        { dispatch: b } = f(ir),
        v = this.getValue(),
        x = s || ((S) => ({ [l]: S })),
        p = t[r],
        h = n !== void 0 ? x(v) : {},
        g = { ...t, ...h }
      return (
        (g[r] = (...S) => {
          ;((this.touched = !0), (this.dirty = !0), this.triggerMetaEvent())
          let R
          ;(a ? (R = a(...S)) : (R = jC(l, ...S)),
            i && (R = i(R, v, d(!0))),
            R !== v && b({ type: 'updateValue', namePath: m, value: R }),
            p && p(...S))
        }),
        mc(u || []).forEach((S) => {
          let R = g[S]
          g[S] = (...E) => {
            R && R(...E)
            let { rules: C } = this.props
            C &&
              C.length &&
              b({ type: 'validateField', namePath: m, triggerName: S })
          }
        }),
        g
      )
    }
    render() {
      let { resetCount: t } = this.state,
        { children: n } = this.props,
        { child: r, isFunction: o } = this.getOnlyChild(n),
        a
      return (
        o
          ? (a = r)
          : qt.isValidElement(r)
            ? (a = qt.cloneElement(r, this.getControlled(r.props)))
            : (Ke(!r, '`children` of Field is not validate ReactElement.'),
              (a = r)),
        qt.createElement(qt.Fragment, { key: t }, a)
      )
    }
  }
  function Xw({ name: e, ...t }) {
    let n = qt.useContext(lr),
      r = qt.useContext(aa),
      o = e !== void 0 ? Se(e) : void 0,
      a = t.isListField ?? !!r,
      i = 'keep'
    return (
      a || (i = `_${(o || []).join('_')}`),
      qt.createElement(
        my,
        fy({ key: i, name: o, isListField: a }, t, { fieldContext: n })
      )
    )
  }
  var pm = Xw
  var xn = T(O())
  function Yw({
    name: e,
    initialValue: t,
    children: n,
    rules: r,
    validateTrigger: o,
    isListField: a
  }) {
    let i = xn.useContext(lr),
      l = xn.useContext(aa),
      c = xn.useRef({ keys: [], id: 0 }).current,
      u = xn.useMemo(
        () => [...(Se(i.prefixName) || []), ...Se(e)],
        [i.prefixName, e]
      ),
      m = xn.useMemo(() => ({ ...i, prefixName: u }), [i, u]),
      f = xn.useMemo(
        () => ({
          getKey: (b) => {
            let v = u.length,
              x = b[v]
            return [c.keys[x], b.slice(v + 1)]
          }
        }),
        [c, u]
      )
    if (typeof n != 'function')
      return (Ke(!1, 'Form.List only accepts function as children.'), null)
    let d = (b, v, { source: x }) => (x === 'internal' ? !1 : b !== v)
    return xn.createElement(
      aa.Provider,
      { value: f },
      xn.createElement(
        lr.Provider,
        { value: m },
        xn.createElement(
          pm,
          {
            name: [],
            shouldUpdate: d,
            rules: r,
            validateTrigger: o,
            initialValue: t,
            isList: !0,
            isListField: a ?? !!l
          },
          ({ value: b = [], onChange: v }, x) => {
            let { getFieldValue: p } = i,
              h = () => p(u || []) || [],
              g = {
                add: (S, R) => {
                  let E = h()
                  ;(R >= 0 && R <= E.length
                    ? ((c.keys = [
                        ...c.keys.slice(0, R),
                        c.id,
                        ...c.keys.slice(R)
                      ]),
                      v([...E.slice(0, R), S, ...E.slice(R)]))
                    : ((c.keys = [...c.keys, c.id]), v([...E, S])),
                    (c.id += 1))
                },
                remove: (S) => {
                  let R = h(),
                    E = new Set(Array.isArray(S) ? S : [S])
                  E.size <= 0 ||
                    ((c.keys = c.keys.filter((C, M) => !E.has(M))),
                    v(R.filter((C, M) => !E.has(M))))
                },
                move(S, R) {
                  if (S === R) return
                  let E = h()
                  S < 0 ||
                    S >= E.length ||
                    R < 0 ||
                    R >= E.length ||
                    ((c.keys = ly(c.keys, S, R)), v(ly(E, S, R)))
                }
              },
              y = b || []
            return (
              Array.isArray(y) || (y = []),
              n(
                y.map((S, R) => {
                  let E = c.keys[R]
                  return (
                    E === void 0 &&
                      ((c.keys[R] = c.id), (E = c.keys[R]), (c.id += 1)),
                    { name: R, key: E, isListField: !0 }
                  )
                }),
                g,
                x
              )
            )
          }
        )
      )
    )
  }
  var $C = Yw
  var gm = T(O())
  function PC(e) {
    let t = !1,
      n = e.length,
      r = []
    return e.length
      ? new Promise((o, a) => {
          e.forEach((i, l) => {
            i.catch((s) => ((t = !0), s)).then((s) => {
              ;((n -= 1), (r[l] = s), !(n > 0) && (t && a(r), o(r)))
            })
          })
        })
      : Promise.resolve([])
  }
  var dy = '__@field_split__'
  function hm(e) {
    return e.map((t) => `${typeof t}:${t}`).join(dy)
  }
  var py = class {
      kvs = new Map()
      set(t, n) {
        this.kvs.set(hm(t), n)
      }
      get(t) {
        return this.kvs.get(hm(t))
      }
      getAsPrefix(t) {
        let n = hm(t),
          r = n + dy,
          o = [],
          a = this.kvs.get(n)
        return (
          a !== void 0 && o.push(a),
          this.kvs.forEach((i, l) => {
            l.startsWith(r) && o.push(i)
          }),
          o
        )
      }
      update(t, n) {
        let r = this.get(t),
          o = n(r)
        o ? this.set(t, o) : this.delete(t)
      }
      delete(t) {
        this.kvs.delete(hm(t))
      }
      map(t) {
        return [...this.kvs.entries()].map(([n, r]) => {
          let o = n.split(dy)
          return t({
            key: o.map((a) => {
              let [, i, l] = a.match(/^([^:]*):(.*)$/)
              return i === 'number' ? Number(l) : l
            }),
            value: r
          })
        })
      }
      toJSON() {
        let t = {}
        return (
          this.map(({ key: n, value: r }) => ((t[n.join('.')] = r), null)),
          t
        )
      }
    },
    Ia = py
  var hy = class {
    formHooked = !1
    forceRootUpdate
    subscribable = !0
    store = {}
    fieldEntities = []
    initialValues = {}
    callbacks = {}
    validateMessages = null
    preserve = null
    lastValidatePromise = null
    watcherCenter = new hc(this)
    constructor(t) {
      this.forceRootUpdate = t
    }
    getForm = () => ({
      getFieldValue: this.getFieldValue,
      getFieldsValue: this.getFieldsValue,
      getFieldError: this.getFieldError,
      getFieldWarning: this.getFieldWarning,
      getFieldsError: this.getFieldsError,
      isFieldsTouched: this.isFieldsTouched,
      isFieldTouched: this.isFieldTouched,
      isFieldValidating: this.isFieldValidating,
      isFieldsValidating: this.isFieldsValidating,
      resetFields: this.resetFields,
      setFields: this.setFields,
      setFieldValue: this.setFieldValue,
      setFieldsValue: this.setFieldsValue,
      validateFields: this.validateFields,
      submit: this.submit,
      _init: !0,
      getInternalHooks: this.getInternalHooks
    })
    getInternalHooks = (t) =>
      t === ir
        ? ((this.formHooked = !0),
          {
            dispatch: this.dispatch,
            initEntityValue: this.initEntityValue,
            registerField: this.registerField,
            useSubscribe: this.useSubscribe,
            setInitialValues: this.setInitialValues,
            destroyForm: this.destroyForm,
            setCallbacks: this.setCallbacks,
            setValidateMessages: this.setValidateMessages,
            getFields: this.getFields,
            setPreserve: this.setPreserve,
            getInitialValue: this.getInitialValue,
            registerWatch: this.registerWatch
          })
        : (Ke(
            !1,
            '`getInternalHooks` is internal usage. Should not call directly.'
          ),
          null)
    useSubscribe = (t) => {
      this.subscribable = t
    }
    prevWithoutPreserves = null
    setInitialValues = (t, n) => {
      if (((this.initialValues = t || {}), n)) {
        let r = Ar(t, this.store)
        ;(this.prevWithoutPreserves?.map(({ key: o }) => {
          r = wt(r, o, st(t, o))
        }),
          (this.prevWithoutPreserves = null),
          this.updateStore(r))
      }
    }
    destroyForm = (t) => {
      if (t) this.updateStore({})
      else {
        let n = new Ia()
        ;(this.getFieldEntities(!0).forEach((r) => {
          this.isMergedPreserve(r.isPreserve()) || n.set(r.getNamePath(), !0)
        }),
          (this.prevWithoutPreserves = n))
      }
    }
    getInitialValue = (t) => {
      let n = st(this.initialValues, t)
      return t.length ? Ar(n) : n
    }
    setCallbacks = (t) => {
      this.callbacks = t
    }
    setValidateMessages = (t) => {
      this.validateMessages = t
    }
    setPreserve = (t) => {
      this.preserve = t
    }
    registerWatch = (t) => this.watcherCenter.register(t)
    notifyWatch = (t = []) => {
      this.watcherCenter.notify(t)
    }
    timeoutId = null
    warningUnhooked = () => {}
    updateStore = (t) => {
      this.store = t
    }
    getFieldEntities = (t = !1) =>
      t
        ? this.fieldEntities.filter((n) => n.getNamePath().length)
        : this.fieldEntities
    getFieldsMap = (t = !1) => {
      let n = new Ia()
      return (
        this.getFieldEntities(t).forEach((r) => {
          let o = r.getNamePath()
          n.set(o, r)
        }),
        n
      )
    }
    getFieldEntitiesForNamePathList = (t, n = !1) => {
      if (!t) return this.getFieldEntities(!0)
      let r = this.getFieldsMap(!0)
      return n
        ? t.flatMap((o) => {
            let a = Se(o),
              i = r.getAsPrefix(a)
            return i.length ? i : [{ INVALIDATE_NAME_PATH: a }]
          })
        : t.map((o) => {
            let a = Se(o)
            return r.get(a) || { INVALIDATE_NAME_PATH: Se(o) }
          })
    }
    getFieldsValue = (t, n) => {
      this.warningUnhooked()
      let r, o
      if (
        (t === !0 || Array.isArray(t)
          ? ((r = t), (o = n))
          : t && typeof t == 'object' && (o = t.filter),
        r === !0 && !o)
      )
        return this.store
      let a = this.getFieldEntitiesForNamePathList(
          Array.isArray(r) ? r : null,
          !0
        ),
        i = [],
        l = []
      a.forEach((c) => {
        let u = c.INVALIDATE_NAME_PATH || c.getNamePath()
        if (c.isList?.()) {
          l.push(u)
          return
        }
        if (!o) i.push(u)
        else {
          let m = 'getMeta' in c ? c.getMeta() : null
          o(m) && i.push(u)
        }
      })
      let s = iy(this.store, i.map(Se))
      return (
        l.forEach((c) => {
          st(s, c) || (s = wt(s, c, []))
        }),
        s
      )
    }
    getFieldValue = (t) => {
      this.warningUnhooked()
      let n = Se(t)
      return st(this.store, n)
    }
    getFieldsError = (t) => (
      this.warningUnhooked(),
      this.getFieldEntitiesForNamePathList(t).map((r, o) =>
        r && !r.INVALIDATE_NAME_PATH
          ? {
              name: r.getNamePath(),
              errors: r.getErrors(),
              warnings: r.getWarnings()
            }
          : { name: Se(t[o]), errors: [], warnings: [] }
      )
    )
    getFieldError = (t) => {
      this.warningUnhooked()
      let n = Se(t)
      return this.getFieldsError([n])[0].errors
    }
    getFieldWarning = (t) => {
      this.warningUnhooked()
      let n = Se(t)
      return this.getFieldsError([n])[0].warnings
    }
    isFieldsTouched = (...t) => {
      this.warningUnhooked()
      let [n, r] = t,
        o,
        a = !1
      t.length === 0
        ? (o = null)
        : t.length === 1
          ? Array.isArray(n)
            ? ((o = n.map(Se)), (a = !1))
            : ((o = null), (a = n))
          : ((o = n.map(Se)), (a = r))
      let i = this.getFieldEntities(!0),
        l = (m) => m.isFieldTouched()
      if (!o) return a ? i.every((m) => l(m) || m.isList()) : i.some(l)
      let s = new Ia()
      ;(o.forEach((m) => {
        s.set(m, [])
      }),
        i.forEach((m) => {
          let f = m.getNamePath()
          o.forEach((d) => {
            d.every((b, v) => f[v] === b) && s.update(d, (b) => [...b, m])
          })
        }))
      let c = (m) => m.some(l),
        u = s.map(({ value: m }) => m)
      return a ? u.every(c) : u.some(c)
    }
    isFieldTouched = (t) => (this.warningUnhooked(), this.isFieldsTouched([t]))
    isFieldsValidating = (t) => {
      this.warningUnhooked()
      let n = this.getFieldEntities()
      if (!t) return n.some((o) => o.isFieldValidating())
      let r = t.map(Se)
      return n.some((o) => {
        let a = o.getNamePath()
        return ia(r, a) && o.isFieldValidating()
      })
    }
    isFieldValidating = (t) => (
      this.warningUnhooked(),
      this.isFieldsValidating([t])
    )
    resetWithFieldInitialValue = (t = {}) => {
      let n = new Ia(),
        r = this.getFieldEntities(!0)
      r.forEach((i) => {
        let { initialValue: l } = i.props,
          s = i.getNamePath()
        if (l !== void 0) {
          let c = n.get(s) || new Set()
          ;(c.add({ entity: i, value: l }), n.set(s, c))
        }
      })
      let o = (i) => {
          i.forEach((l) => {
            let { initialValue: s } = l.props
            if (s !== void 0) {
              let c = l.getNamePath()
              if (this.getInitialValue(c) !== void 0)
                Ke(
                  !1,
                  `Form already set 'initialValues' with path '${c.join('.')}'. Field can not overwrite it.`
                )
              else {
                let m = n.get(c)
                if (m && m.size > 1)
                  Ke(
                    !1,
                    `Multiple Field with path '${c.join('.')}' set 'initialValue'. Can not decide which one to pick.`
                  )
                else if (m) {
                  let f = this.getFieldValue(c)
                  !l.isListField() &&
                    (!t.skipExist || f === void 0) &&
                    this.updateStore(wt(this.store, c, [...m][0].value))
                }
              }
            }
          })
        },
        a
      ;(t.entities
        ? (a = t.entities)
        : t.namePathList
          ? ((a = []),
            t.namePathList.forEach((i) => {
              let l = n.get(i)
              l && a.push(...[...l].map((s) => s.entity))
            }))
          : (a = r),
        o(a))
    }
    resetFields = (t) => {
      this.warningUnhooked()
      let n = this.store
      if (!t) {
        ;(this.updateStore(Ar(this.initialValues)),
          this.resetWithFieldInitialValue(),
          this.notifyObservers(n, null, { type: 'reset' }),
          this.notifyWatch())
        return
      }
      let r = t.map(Se)
      ;(r.forEach((o) => {
        let a = this.getInitialValue(o)
        this.updateStore(wt(this.store, o, a))
      }),
        this.resetWithFieldInitialValue({ namePathList: r }),
        this.notifyObservers(n, r, { type: 'reset' }),
        this.notifyWatch(r))
    }
    setFields = (t) => {
      this.warningUnhooked()
      let n = this.store,
        r = []
      ;(t.forEach((o) => {
        let { name: a, ...i } = o,
          l = Se(a)
        ;(r.push(l),
          'value' in i && this.updateStore(wt(this.store, l, i.value)),
          this.notifyObservers(n, [l], { type: 'setField', data: o }))
      }),
        this.notifyWatch(r))
    }
    getFields = () =>
      this.getFieldEntities(!0).map((r) => {
        let o = r.getNamePath(),
          i = { ...r.getMeta(), name: o, value: this.getFieldValue(o) }
        return (Object.defineProperty(i, 'originRCField', { value: !0 }), i)
      })
    initEntityValue = (t) => {
      let { initialValue: n } = t.props
      if (n !== void 0) {
        let r = t.getNamePath()
        st(this.store, r) === void 0 && this.updateStore(wt(this.store, r, n))
      }
    }
    isMergedPreserve = (t) => (t !== void 0 ? t : this.preserve) ?? !0
    registerField = (t) => {
      this.fieldEntities.push(t)
      let n = t.getNamePath()
      if ((this.notifyWatch([n]), t.props.initialValue !== void 0)) {
        let r = this.store
        ;(this.resetWithFieldInitialValue({ entities: [t], skipExist: !0 }),
          this.notifyObservers(r, [t.getNamePath()], {
            type: 'valueUpdate',
            source: 'internal'
          }))
      }
      return (r, o, a = []) => {
        if (
          ((this.fieldEntities = this.fieldEntities.filter((i) => i !== t)),
          !this.isMergedPreserve(o) && (!r || a.length > 1))
        ) {
          let i = r ? void 0 : this.getInitialValue(n)
          if (
            n.length &&
            this.getFieldValue(n) !== i &&
            this.fieldEntities.every((l) => !Rl(l.getNamePath(), n))
          ) {
            let l = this.store
            ;(this.updateStore(wt(l, n, i, !0)),
              this.notifyObservers(l, [n], { type: 'remove' }),
              this.triggerDependenciesUpdate(l, n))
          }
        }
        this.notifyWatch([n])
      }
    }
    dispatch = (t) => {
      switch (t.type) {
        case 'updateValue': {
          let { namePath: n, value: r } = t
          this.updateValue(n, r)
          break
        }
        case 'validateField': {
          let { namePath: n, triggerName: r } = t
          this.validateFields([n], { triggerName: r })
          break
        }
        default:
      }
    }
    notifyObservers = (t, n, r) => {
      if (this.subscribable) {
        let o = { ...r, store: this.getFieldsValue(!0) }
        this.getFieldEntities().forEach(({ onStoreChange: a }) => {
          a(t, n, o)
        })
      } else this.forceRootUpdate()
    }
    triggerDependenciesUpdate = (t, n) => {
      let r = this.getDependencyChildrenFields(n)
      return (
        r.length && this.validateFields(r, { delayFrame: !0 }),
        this.notifyObservers(t, r, {
          type: 'dependenciesUpdate',
          relatedFields: [n, ...r]
        }),
        r
      )
    }
    updateValue = (t, n) => {
      let r = Se(t),
        o = this.store
      ;(this.updateStore(wt(this.store, r, n)),
        this.notifyObservers(o, [r], {
          type: 'valueUpdate',
          source: 'internal'
        }),
        this.notifyWatch([r]))
      let a = this.triggerDependenciesUpdate(o, r),
        { onValuesChange: i } = this.callbacks
      if (i) {
        let l = iy(this.store, [r]),
          s = this.getFieldsValue(),
          c = wt(s, r, st(l, r))
        i(l, c)
      }
      this.triggerOnFieldsChange([r, ...a])
    }
    setFieldsValue = (t) => {
      this.warningUnhooked()
      let n = this.store
      if (t) {
        let r = Ar(this.store, t)
        this.updateStore(r)
      }
      ;(this.notifyObservers(n, null, {
        type: 'valueUpdate',
        source: 'external'
      }),
        this.notifyWatch())
    }
    setFieldValue = (t, n) => {
      this.setFields([
        { name: t, value: n, errors: [], warnings: [], touched: !0 }
      ])
    }
    getDependencyChildrenFields = (t) => {
      let n = new Set(),
        r = [],
        o = new Ia()
      this.getFieldEntities().forEach((i) => {
        let { dependencies: l } = i.props
        ;(l || []).forEach((s) => {
          let c = Se(s)
          o.update(c, (u = new Set()) => (u.add(i), u))
        })
      })
      let a = (i) => {
        ;(o.get(i) || new Set()).forEach((s) => {
          if (!n.has(s)) {
            n.add(s)
            let c = s.getNamePath()
            s.isFieldDirty() && c.length && (r.push(c), a(c))
          }
        })
      }
      return (a(t), r)
    }
    triggerOnFieldsChange = (t, n) => {
      let { onFieldsChange: r } = this.callbacks
      if (r) {
        let o = this.getFields()
        if (n) {
          let i = new Ia()
          ;(n.forEach(({ name: l, errors: s }) => {
            i.set(l, s)
          }),
            o.forEach((l) => {
              l.errors = i.get(l.name) || l.errors
            }))
        }
        let a = o.filter(({ name: i }) => ia(t, i))
        a.length && r(a, o)
      }
    }
    validateFields = (t, n) => {
      this.warningUnhooked()
      let r, o
      Array.isArray(t) || typeof t == 'string' || typeof n == 'string'
        ? ((r = t), (o = n))
        : (o = t)
      let a = !!r,
        i = a ? r.map(Se) : [],
        l = [...i],
        s = [],
        c = String(Date.now()),
        u = new Set(),
        { recursive: m, dirty: f } = o || {}
      this.getFieldEntities(!0).forEach((x) => {
        let p = x.getNamePath()
        if (
          (a ||
            ((!x.isList() || !i.some((h) => Rl(h, p, !0))) && l.push(p),
            i.push(p)),
          !(!x.props.rules || !x.props.rules.length) &&
            !(f && !x.isFieldDirty()) &&
            (u.add(p.join(c)), !a || ia(i, p, m)))
        ) {
          let h = x.validateRules({
            validateMessages: { ...mm, ...this.validateMessages },
            ...o
          })
          s.push(
            h
              .then(() => ({ name: p, errors: [], warnings: [] }))
              .catch((g) => {
                let y = [],
                  S = []
                return (
                  g.forEach?.(({ rule: { warningOnly: R }, errors: E }) => {
                    R ? S.push(...E) : y.push(...E)
                  }),
                  y.length
                    ? Promise.reject({ name: p, errors: y, warnings: S })
                    : { name: p, errors: y, warnings: S }
                )
              })
          )
        }
      })
      let d = PC(s)
      ;((this.lastValidatePromise = d),
        d
          .catch((x) => x)
          .then((x) => {
            let p = x.map(({ name: h }) => h)
            ;(this.notifyObservers(this.store, p, { type: 'validateFinish' }),
              this.triggerOnFieldsChange(p, x))
          }))
      let b = d
        .then(() =>
          this.lastValidatePromise === d
            ? Promise.resolve(this.getFieldsValue(l))
            : Promise.reject([])
        )
        .catch((x) => {
          let p = x.filter((g) => g && g.errors.length),
            h = p[0]?.errors?.[0]
          return Promise.reject({
            message: h,
            values: this.getFieldsValue(i),
            errorFields: p,
            outOfDate: this.lastValidatePromise !== d
          })
        })
      b.catch((x) => x)
      let v = i.filter((x) => u.has(x.join(c)))
      return (this.triggerOnFieldsChange(v), b)
    }
    submit = () => {
      ;(this.warningUnhooked(),
        this.validateFields()
          .then((t) => {
            let { onFinish: n } = this.callbacks
            if (n)
              try {
                n(t)
              } catch (r) {
                console.error(r)
              }
          })
          .catch((t) => {
            let { onFinishFailed: n } = this.callbacks
            n && n(t)
          }))
    }
  }
  function Gw(e) {
    let t = gm.useRef(null),
      [, n] = gm.useState({})
    if (!t.current)
      if (e) t.current = e
      else {
        let r = () => {
            n({})
          },
          o = new hy(r)
        t.current = o.getForm()
      }
    return [t.current]
  }
  var ym = Gw
  var vt = T(O())
  var la = T(O()),
    gy = la.createContext({
      triggerFormChange: () => {},
      triggerFormFinish: () => {},
      registerForm: () => {},
      unregisterForm: () => {}
    }),
    yy = ({
      validateMessages: e,
      onFormChange: t,
      onFormFinish: n,
      children: r
    }) => {
      let o = la.useContext(gy),
        a = la.useRef({})
      return la.createElement(
        gy.Provider,
        {
          value: {
            ...o,
            validateMessages: { ...o.validateMessages, ...e },
            triggerFormChange: (i, l) => {
              ;(t && t(i, { changedFields: l, forms: a.current }),
                o.triggerFormChange(i, l))
            },
            triggerFormFinish: (i, l) => {
              ;(n && n(i, { values: l, forms: a.current }),
                o.triggerFormFinish(i, l))
            },
            registerForm: (i, l) => {
              ;(i && (a.current = { ...a.current, [i]: l }),
                o.registerForm(i, l))
            },
            unregisterForm: (i) => {
              let l = { ...a.current }
              ;(delete l[i], (a.current = l), o.unregisterForm(i))
            }
          }
        },
        r
      )
    }
  var qC = gy
  function vy() {
    return (
      (vy = Object.assign
        ? Object.assign.bind()
        : function (e) {
            for (var t = 1; t < arguments.length; t++) {
              var n = arguments[t]
              for (var r in n)
                Object.prototype.hasOwnProperty.call(n, r) && (e[r] = n[r])
            }
            return e
          }),
      vy.apply(this, arguments)
    )
  }
  var Kw = (e, t) => {
      let {
          name: n,
          initialValues: r,
          fields: o,
          form: a,
          preserve: i,
          children: l,
          component: s = 'form',
          validateMessages: c,
          validateTrigger: u = 'onChange',
          onValuesChange: m,
          onFieldsChange: f,
          onFinish: d,
          onFinishFailed: b,
          clearOnDestroy: v,
          ...x
        } = e,
        p = vt.useRef(null),
        h = vt.useContext(qC),
        [g] = ym(a),
        {
          useSubscribe: y,
          setInitialValues: S,
          setCallbacks: R,
          setValidateMessages: E,
          setPreserve: C,
          destroyForm: M
        } = g.getInternalHooks(ir)
      ;(vt.useImperativeHandle(t, () => ({ ...g, nativeElement: p.current })),
        vt.useEffect(
          () => (
            h.registerForm(n, g),
            () => {
              h.unregisterForm(n)
            }
          ),
          [h, g, n]
        ),
        E({ ...h.validateMessages, ...c }),
        R({
          onValuesChange: m,
          onFieldsChange: (F, ...pe) => {
            ;(h.triggerFormChange(n, F), f && f(F, ...pe))
          },
          onFinish: (F) => {
            ;(h.triggerFormFinish(n, F), d && d(F))
          },
          onFinishFailed: b
        }),
        C(i))
      let w = vt.useRef(null)
      ;(S(r, !w.current),
        w.current || (w.current = !0),
        vt.useEffect(() => () => M(v), []))
      let _,
        z = typeof l == 'function'
      if (z) {
        let F = g.getFieldsValue(!0)
        _ = l(F, g)
      } else _ = l
      y(!z)
      let U = vt.useRef(null)
      vt.useEffect(() => {
        ;(BC(U.current || [], o || []) || g.setFields(o || []), (U.current = o))
      }, [o, g])
      let L = vt.useMemo(() => ({ ...g, validateTrigger: u }), [g, u]),
        V = vt.createElement(
          aa.Provider,
          { value: null },
          vt.createElement(lr.Provider, { value: L }, _)
        )
      return s === !1
        ? V
        : vt.createElement(
            s,
            vy({}, x, {
              ref: p,
              onSubmit: (F) => {
                ;(F.preventDefault(), F.stopPropagation(), g.submit())
              },
              onReset: (F) => {
                ;(F.preventDefault(), g.resetFields(), x.onReset?.(F))
              }
            }),
            V
          )
    },
    kC = Kw
  var sr = T(O())
  function by(e) {
    try {
      return JSON.stringify(e)
    } catch {
      return Math.random()
    }
  }
  function Qw(...e) {
    let [t, n = {}] = e,
      r = uC(n) ? { form: n } : n,
      o = r.form,
      [a, i] = (0, sr.useState)(() =>
        typeof t == 'function' ? t({}) : void 0
      ),
      l = (0, sr.useMemo)(() => by(a), [a]),
      s = (0, sr.useRef)(l)
    s.current = l
    let c = (0, sr.useContext)(lr),
      u = o || c,
      m = u && u._init,
      { getFieldsValue: f, getInternalHooks: d } = u,
      { registerWatch: b } = d(ir),
      v = I((p, h) => {
        let g = r.preserve ? (h ?? f(!0)) : (p ?? f()),
          y = typeof t == 'function' ? t(g) : st(g, Se(t))
        by(a) !== by(y) && i(y)
      }),
      x = typeof t == 'function' ? t : JSON.stringify(t)
    return (
      (0, sr.useEffect)(() => {
        m && v()
      }, [m, x]),
      (0, sr.useEffect)(
        () =>
          m
            ? b((h, g) => {
                v(h, g)
              })
            : void 0,
        [m]
      ),
      a
    )
  }
  var FC = Qw
  var Zw = XC.forwardRef(kC),
    yc = Zw
  yc.FormProvider = yy
  yc.Field = pm
  yc.List = $C
  yc.useForm = ym
  yc.useWatch = FC
  var YC = sa.createContext({}),
    GC = ({ children: e, status: t, override: n }) => {
      let r = sa.useContext(YC),
        o = sa.useMemo(() => {
          let a = { ...r }
          return (
            n && delete a.isFormItemInput,
            t && (delete a.status, delete a.hasFeedback, delete a.feedbackIcon),
            a
          )
        }, [t, n, r])
      return sa.createElement(YC.Provider, { value: o }, e)
    }
  var ql = T(O())
  var ei = T(O())
  var KC = {
    aliceblue: '9ehhb',
    antiquewhite: '9sgk7',
    aqua: '1ekf',
    aquamarine: '4zsno',
    azure: '9eiv3',
    beige: '9lhp8',
    bisque: '9zg04',
    black: '0',
    blanchedalmond: '9zhe5',
    blue: '73',
    blueviolet: '5e31e',
    brown: '6g016',
    burlywood: '8ouiv',
    cadetblue: '3qba8',
    chartreuse: '4zshs',
    chocolate: '87k0u',
    coral: '9yvyo',
    cornflowerblue: '3xael',
    cornsilk: '9zjz0',
    crimson: '8l4xo',
    cyan: '1ekf',
    darkblue: '3v',
    darkcyan: 'rkb',
    darkgoldenrod: '776yz',
    darkgray: '6mbhl',
    darkgreen: 'jr4',
    darkgrey: '6mbhl',
    darkkhaki: '7ehkb',
    darkmagenta: '5f91n',
    darkolivegreen: '3bzfz',
    darkorange: '9yygw',
    darkorchid: '5z6x8',
    darkred: '5f8xs',
    darksalmon: '9441m',
    darkseagreen: '5lwgf',
    darkslateblue: '2th1n',
    darkslategray: '1ugcv',
    darkslategrey: '1ugcv',
    darkturquoise: '14up',
    darkviolet: '5rw7n',
    deeppink: '9yavn',
    deepskyblue: '11xb',
    dimgray: '442g9',
    dimgrey: '442g9',
    dodgerblue: '16xof',
    firebrick: '6y7tu',
    floralwhite: '9zkds',
    forestgreen: '1cisi',
    fuchsia: '9y70f',
    gainsboro: '8m8kc',
    ghostwhite: '9pq0v',
    goldenrod: '8j4f4',
    gold: '9zda8',
    gray: '50i2o',
    green: 'pa8',
    greenyellow: '6senj',
    grey: '50i2o',
    honeydew: '9eiuo',
    hotpink: '9yrp0',
    indianred: '80gnw',
    indigo: '2xcoy',
    ivory: '9zldc',
    khaki: '9edu4',
    lavenderblush: '9ziet',
    lavender: '90c8q',
    lawngreen: '4vk74',
    lemonchiffon: '9zkct',
    lightblue: '6s73a',
    lightcoral: '9dtog',
    lightcyan: '8s1rz',
    lightgoldenrodyellow: '9sjiq',
    lightgray: '89jo3',
    lightgreen: '5nkwg',
    lightgrey: '89jo3',
    lightpink: '9z6wx',
    lightsalmon: '9z2ii',
    lightseagreen: '19xgq',
    lightskyblue: '5arju',
    lightslategray: '4nwk9',
    lightslategrey: '4nwk9',
    lightsteelblue: '6wau6',
    lightyellow: '9zlcw',
    lime: '1edc',
    limegreen: '1zcxe',
    linen: '9shk6',
    magenta: '9y70f',
    maroon: '4zsow',
    mediumaquamarine: '40eju',
    mediumblue: '5p',
    mediumorchid: '79qkz',
    mediumpurple: '5r3rv',
    mediumseagreen: '2d9ip',
    mediumslateblue: '4tcku',
    mediumspringgreen: '1di2',
    mediumturquoise: '2uabw',
    mediumvioletred: '7rn9h',
    midnightblue: 'z980',
    mintcream: '9ljp6',
    mistyrose: '9zg0x',
    moccasin: '9zfzp',
    navajowhite: '9zest',
    navy: '3k',
    oldlace: '9wq92',
    olive: '50hz4',
    olivedrab: '472ub',
    orange: '9z3eo',
    orangered: '9ykg0',
    orchid: '8iu3a',
    palegoldenrod: '9bl4a',
    palegreen: '5yw0o',
    paleturquoise: '6v4ku',
    palevioletred: '8k8lv',
    papayawhip: '9zi6t',
    peachpuff: '9ze0p',
    peru: '80oqn',
    pink: '9z8wb',
    plum: '8nba5',
    powderblue: '6wgdi',
    purple: '4zssg',
    rebeccapurple: '3zk49',
    red: '9y6tc',
    rosybrown: '7cv4f',
    royalblue: '2jvtt',
    saddlebrown: '5fmkz',
    salmon: '9rvci',
    sandybrown: '9jn1c',
    seagreen: '1tdnb',
    seashell: '9zje6',
    sienna: '6973h',
    silver: '7ir40',
    skyblue: '5arjf',
    slateblue: '45e4t',
    slategray: '4e100',
    slategrey: '4e100',
    snow: '9zke2',
    springgreen: '1egv',
    steelblue: '2r1kk',
    tan: '87yx8',
    teal: 'pds',
    thistle: '8ggk8',
    tomato: '9yqfb',
    turquoise: '2j4r4',
    violet: '9b10u',
    wheat: '9ld4j',
    white: '9zldr',
    whitesmoke: '9lhpx',
    yellow: '9zl6o',
    yellowgreen: '61fzm'
  }
  var bt = Math.round
  function Sy(e, t) {
    let n =
        e
          .replace(/^[^(]*\((.*)/, '$1')
          .replace(/\).*/, '')
          .match(/\d*\.?\d+%?/g) || [],
      r = n.map((o) => parseFloat(o))
    for (let o = 0; o < 3; o += 1) r[o] = t(r[o] || 0, n[o] || '', o)
    return (
      n[3] ? (r[3] = n[3].includes('%') ? r[3] / 100 : r[3]) : (r[3] = 1),
      r
    )
  }
  var QC = (e, t, n) => (n === 0 ? e : e / 100)
  function vc(e, t) {
    let n = t || 255
    return e > n ? n : e < 0 ? 0 : e
  }
  var Ne = class e {
    isValid = !0
    r = 0
    g = 0
    b = 0
    a = 1
    _h
    _hsl_s
    _hsv_s
    _l
    _v
    _max
    _min
    _brightness
    constructor(t) {
      function n(r) {
        return r[0] in t && r[1] in t && r[2] in t
      }
      if (t)
        if (typeof t == 'string') {
          let o = function (a) {
              return r.startsWith(a)
            },
            r = t.trim()
          if (/^#?[A-F\d]{3,8}$/i.test(r)) this.fromHexString(r)
          else if (o('rgb')) this.fromRgbString(r)
          else if (o('hsl')) this.fromHslString(r)
          else if (o('hsv') || o('hsb')) this.fromHsvString(r)
          else {
            let a = KC[r.toLowerCase()]
            a &&
              this.fromHexString(parseInt(a, 36).toString(16).padStart(6, '0'))
          }
        } else if (t instanceof e)
          ((this.r = t.r),
            (this.g = t.g),
            (this.b = t.b),
            (this.a = t.a),
            (this._h = t._h),
            (this._hsl_s = t._hsl_s),
            (this._hsv_s = t._hsv_s),
            (this._l = t._l),
            (this._v = t._v))
        else if (n('rgb'))
          ((this.r = vc(t.r)),
            (this.g = vc(t.g)),
            (this.b = vc(t.b)),
            (this.a = typeof t.a == 'number' ? vc(t.a, 1) : 1))
        else if (n('hsl')) this.fromHsl(t)
        else if (n('hsv')) this.fromHsv(t)
        else
          throw new Error(
            '@ant-design/fast-color: unsupported input ' + JSON.stringify(t)
          )
    }
    setR(t) {
      return this._sc('r', t)
    }
    setG(t) {
      return this._sc('g', t)
    }
    setB(t) {
      return this._sc('b', t)
    }
    setA(t) {
      return this._sc('a', t, 1)
    }
    setHue(t) {
      let n = this.toHsv()
      return ((n.h = t), this._c(n))
    }
    getLuminance() {
      function t(a) {
        let i = a / 255
        return i <= 0.03928 ? i / 12.92 : Math.pow((i + 0.055) / 1.055, 2.4)
      }
      let n = t(this.r),
        r = t(this.g),
        o = t(this.b)
      return 0.2126 * n + 0.7152 * r + 0.0722 * o
    }
    getHue() {
      if (typeof this._h > 'u') {
        let t = this.getMax() - this.getMin()
        t === 0
          ? (this._h = 0)
          : (this._h = bt(
              60 *
                (this.r === this.getMax()
                  ? (this.g - this.b) / t + (this.g < this.b ? 6 : 0)
                  : this.g === this.getMax()
                    ? (this.b - this.r) / t + 2
                    : (this.r - this.g) / t + 4)
            ))
      }
      return this._h
    }
    getSaturation() {
      return this.getHSVSaturation()
    }
    getHSVSaturation() {
      if (typeof this._hsv_s > 'u') {
        let t = this.getMax() - this.getMin()
        t === 0 ? (this._hsv_s = 0) : (this._hsv_s = t / this.getMax())
      }
      return this._hsv_s
    }
    getHSLSaturation() {
      if (typeof this._hsl_s > 'u') {
        let t = this.getMax() - this.getMin()
        if (t === 0) this._hsl_s = 0
        else {
          let n = this.getLightness()
          this._hsl_s = t / 255 / (1 - Math.abs(2 * n - 1))
        }
      }
      return this._hsl_s
    }
    getLightness() {
      return (
        typeof this._l > 'u' &&
          (this._l = (this.getMax() + this.getMin()) / 510),
        this._l
      )
    }
    getValue() {
      return (typeof this._v > 'u' && (this._v = this.getMax() / 255), this._v)
    }
    getBrightness() {
      return (
        typeof this._brightness > 'u' &&
          (this._brightness =
            (this.r * 299 + this.g * 587 + this.b * 114) / 1e3),
        this._brightness
      )
    }
    darken(t = 10) {
      let n = this.getHue(),
        r = this.getSaturation(),
        o = this.getLightness() - t / 100
      return (o < 0 && (o = 0), this._c({ h: n, s: r, l: o, a: this.a }))
    }
    lighten(t = 10) {
      let n = this.getHue(),
        r = this.getSaturation(),
        o = this.getLightness() + t / 100
      return (o > 1 && (o = 1), this._c({ h: n, s: r, l: o, a: this.a }))
    }
    mix(t, n = 50) {
      let r = this._c(t),
        o = n / 100,
        a = (l) => (r[l] - this[l]) * o + this[l],
        i = {
          r: bt(a('r')),
          g: bt(a('g')),
          b: bt(a('b')),
          a: bt(a('a') * 100) / 100
        }
      return this._c(i)
    }
    tint(t = 10) {
      return this.mix({ r: 255, g: 255, b: 255, a: 1 }, t)
    }
    shade(t = 10) {
      return this.mix({ r: 0, g: 0, b: 0, a: 1 }, t)
    }
    onBackground(t) {
      let n = this._c(t),
        r = this.a + n.a * (1 - this.a),
        o = (a) => bt((this[a] * this.a + n[a] * n.a * (1 - this.a)) / r)
      return this._c({ r: o('r'), g: o('g'), b: o('b'), a: r })
    }
    isDark() {
      return this.getBrightness() < 128
    }
    isLight() {
      return this.getBrightness() >= 128
    }
    equals(t) {
      return (
        this.r === t.r && this.g === t.g && this.b === t.b && this.a === t.a
      )
    }
    clone() {
      return this._c(this)
    }
    toHexString() {
      let t = '#',
        n = (this.r || 0).toString(16)
      t += n.length === 2 ? n : '0' + n
      let r = (this.g || 0).toString(16)
      t += r.length === 2 ? r : '0' + r
      let o = (this.b || 0).toString(16)
      if (
        ((t += o.length === 2 ? o : '0' + o),
        typeof this.a == 'number' && this.a >= 0 && this.a < 1)
      ) {
        let a = bt(this.a * 255).toString(16)
        t += a.length === 2 ? a : '0' + a
      }
      return t
    }
    toHsl() {
      return {
        h: this.getHue(),
        s: this.getHSLSaturation(),
        l: this.getLightness(),
        a: this.a
      }
    }
    toHslString() {
      let t = this.getHue(),
        n = bt(this.getHSLSaturation() * 100),
        r = bt(this.getLightness() * 100)
      return this.a !== 1
        ? `hsla(${t},${n}%,${r}%,${this.a})`
        : `hsl(${t},${n}%,${r}%)`
    }
    toHsv() {
      return {
        h: this.getHue(),
        s: this.getHSVSaturation(),
        v: this.getValue(),
        a: this.a
      }
    }
    toRgb() {
      return { r: this.r, g: this.g, b: this.b, a: this.a }
    }
    toRgbString() {
      return this.a !== 1
        ? `rgba(${this.r},${this.g},${this.b},${this.a})`
        : `rgb(${this.r},${this.g},${this.b})`
    }
    toString() {
      return this.toRgbString()
    }
    _sc(t, n, r) {
      let o = this.clone()
      return ((o[t] = vc(n, r)), o)
    }
    _c(t) {
      return new this.constructor(t)
    }
    getMax() {
      return (
        typeof this._max > 'u' &&
          (this._max = Math.max(this.r, this.g, this.b)),
        this._max
      )
    }
    getMin() {
      return (
        typeof this._min > 'u' &&
          (this._min = Math.min(this.r, this.g, this.b)),
        this._min
      )
    }
    fromHexString(t) {
      let n = t.replace('#', '')
      function r(o, a) {
        return parseInt(n[o] + n[a || o], 16)
      }
      n.length < 6
        ? ((this.r = r(0)),
          (this.g = r(1)),
          (this.b = r(2)),
          (this.a = n[3] ? r(3) / 255 : 1))
        : ((this.r = r(0, 1)),
          (this.g = r(2, 3)),
          (this.b = r(4, 5)),
          (this.a = n[6] ? r(6, 7) / 255 : 1))
    }
    fromHsl({ h: t, s: n, l: r, a: o }) {
      let a = ((t % 360) + 360) % 360
      if (
        ((this._h = a),
        (this._hsl_s = n),
        (this._l = r),
        (this.a = typeof o == 'number' ? o : 1),
        n <= 0)
      ) {
        let d = bt(r * 255)
        ;((this.r = d), (this.g = d), (this.b = d))
        return
      }
      let i = 0,
        l = 0,
        s = 0,
        c = a / 60,
        u = (1 - Math.abs(2 * r - 1)) * n,
        m = u * (1 - Math.abs((c % 2) - 1))
      c >= 0 && c < 1
        ? ((i = u), (l = m))
        : c >= 1 && c < 2
          ? ((i = m), (l = u))
          : c >= 2 && c < 3
            ? ((l = u), (s = m))
            : c >= 3 && c < 4
              ? ((l = m), (s = u))
              : c >= 4 && c < 5
                ? ((i = m), (s = u))
                : c >= 5 && c < 6 && ((i = u), (s = m))
      let f = r - u / 2
      ;((this.r = bt((i + f) * 255)),
        (this.g = bt((l + f) * 255)),
        (this.b = bt((s + f) * 255)))
    }
    fromHsv({ h: t, s: n, v: r, a: o }) {
      let a = ((t % 360) + 360) % 360
      ;((this._h = a),
        (this._hsv_s = n),
        (this._v = r),
        (this.a = typeof o == 'number' ? o : 1))
      let i = bt(r * 255)
      if (((this.r = i), (this.g = i), (this.b = i), n <= 0)) return
      let l = a / 60,
        s = Math.floor(l),
        c = l - s,
        u = bt(r * (1 - n) * 255),
        m = bt(r * (1 - n * c) * 255),
        f = bt(r * (1 - n * (1 - c)) * 255)
      switch (s) {
        case 0:
          ;((this.g = f), (this.b = u))
          break
        case 1:
          ;((this.r = m), (this.b = u))
          break
        case 2:
          ;((this.r = u), (this.b = f))
          break
        case 3:
          ;((this.r = u), (this.g = m))
          break
        case 4:
          ;((this.r = f), (this.g = u))
          break
        default:
          ;((this.g = u), (this.b = m))
          break
      }
    }
    fromHsvString(t) {
      let n = Sy(t, QC)
      this.fromHsv({ h: n[0], s: n[1], v: n[2], a: n[3] })
    }
    fromHslString(t) {
      let n = Sy(t, QC)
      this.fromHsl({ h: n[0], s: n[1], l: n[2], a: n[3] })
    }
    fromRgbString(t) {
      let n = Sy(t, (r, o) => (o.includes('%') ? bt((r / 100) * 255) : r))
      ;((this.r = n[0]), (this.g = n[1]), (this.b = n[2]), (this.a = n[3]))
    }
  }
  var vm = 2,
    ZC = 0.16,
    Ww = 0.05,
    Iw = 0.05,
    Jw = 0.15,
    eR = 5,
    tR = 4,
    eN = [
      { index: 7, amount: 15 },
      { index: 6, amount: 25 },
      { index: 5, amount: 30 },
      { index: 5, amount: 45 },
      { index: 5, amount: 65 },
      { index: 5, amount: 85 },
      { index: 4, amount: 90 },
      { index: 3, amount: 95 },
      { index: 2, amount: 97 },
      { index: 1, amount: 98 }
    ]
  function WC(e, t, n) {
    let r
    return (
      Math.round(e.h) >= 60 && Math.round(e.h) <= 240
        ? (r = n ? Math.round(e.h) - vm * t : Math.round(e.h) + vm * t)
        : (r = n ? Math.round(e.h) + vm * t : Math.round(e.h) - vm * t),
      r < 0 ? (r += 360) : r >= 360 && (r -= 360),
      r
    )
  }
  function IC(e, t, n) {
    if (e.h === 0 && e.s === 0) return e.s
    let r
    return (
      n ? (r = e.s - ZC * t) : t === tR ? (r = e.s + ZC) : (r = e.s + Ww * t),
      r > 1 && (r = 1),
      n && t === eR && r > 0.1 && (r = 0.1),
      r < 0.06 && (r = 0.06),
      Math.round(r * 100) / 100
    )
  }
  function JC(e, t, n) {
    let r
    return (
      n ? (r = e.v + Iw * t) : (r = e.v - Jw * t),
      (r = Math.max(0, Math.min(1, r))),
      Math.round(r * 100) / 100
    )
  }
  function ca(e, t = {}) {
    let n = [],
      r = new Ne(e),
      o = r.toHsv()
    for (let a = eR; a > 0; a -= 1) {
      let i = new Ne({ h: WC(o, a, !0), s: IC(o, a, !0), v: JC(o, a, !0) })
      n.push(i)
    }
    n.push(r)
    for (let a = 1; a <= tR; a += 1) {
      let i = new Ne({ h: WC(o, a), s: IC(o, a), v: JC(o, a) })
      n.push(i)
    }
    return t.theme === 'dark'
      ? eN.map(({ index: a, amount: i }) =>
          new Ne(t.backgroundColor || '#141414').mix(n[a], i).toHexString()
        )
      : n.map((a) => a.toHexString())
  }
  var bm = {
      red: '#F5222D',
      volcano: '#FA541C',
      orange: '#FA8C16',
      gold: '#FAAD14',
      yellow: '#FADB14',
      lime: '#A0D911',
      green: '#52C41A',
      cyan: '#13C2C2',
      blue: '#1677FF',
      geekblue: '#2F54EB',
      purple: '#722ED1',
      magenta: '#EB2F96',
      grey: '#666666'
    },
    xy = [
      '#fff1f0',
      '#ffccc7',
      '#ffa39e',
      '#ff7875',
      '#ff4d4f',
      '#f5222d',
      '#cf1322',
      '#a8071a',
      '#820014',
      '#5c0011'
    ]
  xy.primary = xy[5]
  var Ey = [
    '#fff2e8',
    '#ffd8bf',
    '#ffbb96',
    '#ff9c6e',
    '#ff7a45',
    '#fa541c',
    '#d4380d',
    '#ad2102',
    '#871400',
    '#610b00'
  ]
  Ey.primary = Ey[5]
  var Cy = [
    '#fff7e6',
    '#ffe7ba',
    '#ffd591',
    '#ffc069',
    '#ffa940',
    '#fa8c16',
    '#d46b08',
    '#ad4e00',
    '#873800',
    '#612500'
  ]
  Cy.primary = Cy[5]
  var Ry = [
    '#fffbe6',
    '#fff1b8',
    '#ffe58f',
    '#ffd666',
    '#ffc53d',
    '#faad14',
    '#d48806',
    '#ad6800',
    '#874d00',
    '#613400'
  ]
  Ry.primary = Ry[5]
  var Ty = [
    '#feffe6',
    '#ffffb8',
    '#fffb8f',
    '#fff566',
    '#ffec3d',
    '#fadb14',
    '#d4b106',
    '#ad8b00',
    '#876800',
    '#614700'
  ]
  Ty.primary = Ty[5]
  var Ay = [
    '#fcffe6',
    '#f4ffb8',
    '#eaff8f',
    '#d3f261',
    '#bae637',
    '#a0d911',
    '#7cb305',
    '#5b8c00',
    '#3f6600',
    '#254000'
  ]
  Ay.primary = Ay[5]
  var Oy = [
    '#f6ffed',
    '#d9f7be',
    '#b7eb8f',
    '#95de64',
    '#73d13d',
    '#52c41a',
    '#389e0d',
    '#237804',
    '#135200',
    '#092b00'
  ]
  Oy.primary = Oy[5]
  var My = [
    '#e6fffb',
    '#b5f5ec',
    '#87e8de',
    '#5cdbd3',
    '#36cfc9',
    '#13c2c2',
    '#08979c',
    '#006d75',
    '#00474f',
    '#002329'
  ]
  My.primary = My[5]
  var bc = [
    '#e6f4ff',
    '#bae0ff',
    '#91caff',
    '#69b1ff',
    '#4096ff',
    '#1677ff',
    '#0958d9',
    '#003eb3',
    '#002c8c',
    '#001d66'
  ]
  bc.primary = bc[5]
  var _y = [
    '#f0f5ff',
    '#d6e4ff',
    '#adc6ff',
    '#85a5ff',
    '#597ef7',
    '#2f54eb',
    '#1d39c4',
    '#10239e',
    '#061178',
    '#030852'
  ]
  _y.primary = _y[5]
  var wy = [
    '#f9f0ff',
    '#efdbff',
    '#d3adf7',
    '#b37feb',
    '#9254de',
    '#722ed1',
    '#531dab',
    '#391085',
    '#22075e',
    '#120338'
  ]
  wy.primary = wy[5]
  var Ny = [
    '#fff0f6',
    '#ffd6e7',
    '#ffadd2',
    '#ff85c0',
    '#f759ab',
    '#eb2f96',
    '#c41d7f',
    '#9e1068',
    '#780650',
    '#520339'
  ]
  Ny.primary = Ny[5]
  var zy = [
    '#a6a6a6',
    '#999999',
    '#8c8c8c',
    '#808080',
    '#737373',
    '#666666',
    '#404040',
    '#1a1a1a',
    '#000000',
    '#000000'
  ]
  zy.primary = zy[5]
  var Sm = {
      red: xy,
      volcano: Ey,
      orange: Cy,
      gold: Ry,
      yellow: Ty,
      lime: Ay,
      green: Oy,
      cyan: My,
      blue: bc,
      geekblue: _y,
      purple: wy,
      magenta: Ny,
      grey: zy
    },
    nR = [
      '#2a1215',
      '#431418',
      '#58181c',
      '#791a1f',
      '#a61d24',
      '#d32029',
      '#e84749',
      '#f37370',
      '#f89f9a',
      '#fac8c3'
    ]
  nR.primary = nR[5]
  var rR = [
    '#2b1611',
    '#441d12',
    '#592716',
    '#7c3118',
    '#aa3e19',
    '#d84a1b',
    '#e87040',
    '#f3956a',
    '#f8b692',
    '#fad4bc'
  ]
  rR.primary = rR[5]
  var oR = [
    '#2b1d11',
    '#442a11',
    '#593815',
    '#7c4a15',
    '#aa6215',
    '#d87a16',
    '#e89a3c',
    '#f3b765',
    '#f8cf8d',
    '#fae3b7'
  ]
  oR.primary = oR[5]
  var aR = [
    '#2b2111',
    '#443111',
    '#594214',
    '#7c5914',
    '#aa7714',
    '#d89614',
    '#e8b339',
    '#f3cc62',
    '#f8df8b',
    '#faedb5'
  ]
  aR.primary = aR[5]
  var iR = [
    '#2b2611',
    '#443b11',
    '#595014',
    '#7c6e14',
    '#aa9514',
    '#d8bd14',
    '#e8d639',
    '#f3ea62',
    '#f8f48b',
    '#fafab5'
  ]
  iR.primary = iR[5]
  var lR = [
    '#1f2611',
    '#2e3c10',
    '#3e4f13',
    '#536d13',
    '#6f9412',
    '#8bbb11',
    '#a9d134',
    '#c9e75d',
    '#e4f88b',
    '#f0fab5'
  ]
  lR.primary = lR[5]
  var sR = [
    '#162312',
    '#1d3712',
    '#274916',
    '#306317',
    '#3c8618',
    '#49aa19',
    '#6abe39',
    '#8fd460',
    '#b2e58b',
    '#d5f2bb'
  ]
  sR.primary = sR[5]
  var cR = [
    '#112123',
    '#113536',
    '#144848',
    '#146262',
    '#138585',
    '#13a8a8',
    '#33bcb7',
    '#58d1c9',
    '#84e2d8',
    '#b2f1e8'
  ]
  cR.primary = cR[5]
  var uR = [
    '#111a2c',
    '#112545',
    '#15325b',
    '#15417e',
    '#1554ad',
    '#1668dc',
    '#3c89e8',
    '#65a9f3',
    '#8dc5f8',
    '#b7dcfa'
  ]
  uR.primary = uR[5]
  var fR = [
    '#131629',
    '#161d40',
    '#1c2755',
    '#203175',
    '#263ea0',
    '#2b4acb',
    '#5273e0',
    '#7f9ef3',
    '#a8c1f8',
    '#d2e0fa'
  ]
  fR.primary = fR[5]
  var mR = [
    '#1a1325',
    '#24163a',
    '#301c4d',
    '#3e2069',
    '#51258f',
    '#642ab5',
    '#854eca',
    '#ab7ae0',
    '#cda8f0',
    '#ebd7fa'
  ]
  mR.primary = mR[5]
  var dR = [
    '#291321',
    '#40162f',
    '#551c3b',
    '#75204f',
    '#a02669',
    '#cb2b83',
    '#e0529c',
    '#f37fb7',
    '#f8a8cc',
    '#fad2e3'
  ]
  dR.primary = dR[5]
  var pR = [
    '#151515',
    '#1f1f1f',
    '#2d2d2d',
    '#393939',
    '#494949',
    '#5a5a5a',
    '#6a6a6a',
    '#7b7b7b',
    '#888888',
    '#969696'
  ]
  pR.primary = pR[5]
  var hR = T(O()),
    tN = (0, hR.createContext)({}),
    Tl = tN
  var bR = T(O())
  var Ja = T(O())
  function nN(e) {
    return e.replace(/-(.)/g, (t, n) => n.toUpperCase())
  }
  function yR(e, t) {
    Ke(e, `[@ant-design/icons] ${t}`)
  }
  function Dy(e) {
    return (
      typeof e == 'object' &&
      typeof e.name == 'string' &&
      typeof e.theme == 'string' &&
      (typeof e.icon == 'object' || typeof e.icon == 'function')
    )
  }
  function gR(e = {}) {
    return Object.keys(e).reduce((t, n) => {
      let r = e[n]
      return (
        n === 'class'
          ? ((t.className = r), delete t.class)
          : (delete t[n], (t[nN(n)] = r)),
        t
      )
    }, {})
  }
  function xm(e, t, n) {
    return n
      ? Ja.default.createElement(
          e.tag,
          { key: t, ...gR(e.attrs), ...n },
          (e.children || []).map((r, o) => xm(r, `${t}-${e.tag}-${o}`))
        )
      : Ja.default.createElement(
          e.tag,
          { key: t, ...gR(e.attrs) },
          (e.children || []).map((r, o) => xm(r, `${t}-${e.tag}-${o}`))
        )
  }
  function Ly(e) {
    return ca(e)[0]
  }
  function Em(e) {
    return e ? (Array.isArray(e) ? e : [e]) : []
  }
  var rN = `
.anticon {
  display: inline-flex;
  align-items: center;
  color: inherit;
  font-style: normal;
  line-height: 0;
  text-align: center;
  text-transform: none;
  vertical-align: -0.125em;
  text-rendering: optimizeLegibility;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

.anticon > * {
  line-height: 1;
}

.anticon svg {
  display: inline-block;
  vertical-align: inherit;
}

.anticon::before {
  display: none;
}

.anticon .anticon-icon {
  display: block;
}

.anticon[tabindex] {
  cursor: pointer;
}

.anticon-spin {
  -webkit-animation: loadingCircle 1s infinite linear;
  animation: loadingCircle 1s infinite linear;
}

@-webkit-keyframes loadingCircle {
  100% {
    -webkit-transform: rotate(360deg);
    transform: rotate(360deg);
  }
}

@keyframes loadingCircle {
  100% {
    -webkit-transform: rotate(360deg);
    transform: rotate(360deg);
  }
}
`,
    vR = (e) => {
      let { csp: t, prefixCls: n, layer: r } = (0, Ja.useContext)(Tl),
        o = rN
      ;(n && (o = o.replace(/anticon/g, n)),
        r &&
          (o = `@layer ${r} {
${o}
}`),
        (0, Ja.useEffect)(() => {
          let a = e.current,
            i = ea(a)
          Ht(o, '@ant-design-icons', { prepend: !r, csp: t, attachTo: i })
        }, []))
    }
  var Sc = { primaryColor: '#333', secondaryColor: '#E6E6E6', calculated: !1 }
  function oN({ primaryColor: e, secondaryColor: t }) {
    ;((Sc.primaryColor = e),
      (Sc.secondaryColor = t || Ly(e)),
      (Sc.calculated = !!t))
  }
  function aN() {
    return { ...Sc }
  }
  var Cm = (e) => {
    let {
        icon: t,
        className: n,
        onClick: r,
        style: o,
        primaryColor: a,
        secondaryColor: i,
        ...l
      } = e,
      s = bR.useRef(null),
      c = Sc
    if (
      (a && (c = { primaryColor: a, secondaryColor: i || Ly(a) }),
      vR(s),
      yR(Dy(t), `icon should be icon definiton, but got ${t}`),
      !Dy(t))
    )
      return null
    let u = t
    return (
      u &&
        typeof u.icon == 'function' &&
        (u = { ...u, icon: u.icon(c.primaryColor, c.secondaryColor) }),
      xm(u.icon, `svg-${u.name}`, {
        className: n,
        onClick: r,
        style: o,
        'data-icon': u.name,
        width: '1em',
        height: '1em',
        fill: 'currentColor',
        'aria-hidden': 'true',
        ...l,
        ref: s
      })
    )
  }
  Cm.displayName = 'IconReact'
  Cm.getTwoToneColors = aN
  Cm.setTwoToneColors = oN
  var xc = Cm
  function Hy(e) {
    let [t, n] = Em(e)
    return xc.setTwoToneColors({ primaryColor: t, secondaryColor: n })
  }
  function SR() {
    let e = xc.getTwoToneColors()
    return e.calculated ? [e.primaryColor, e.secondaryColor] : e.primaryColor
  }
  function Vy() {
    return (
      (Vy = Object.assign
        ? Object.assign.bind()
        : function (e) {
            for (var t = 1; t < arguments.length; t++) {
              var n = arguments[t]
              for (var r in n)
                Object.prototype.hasOwnProperty.call(n, r) && (e[r] = n[r])
            }
            return e
          }),
      Vy.apply(this, arguments)
    )
  }
  Hy(bc.primary)
  var Uy = ei.forwardRef((e, t) => {
    let {
        className: n,
        icon: r,
        spin: o,
        rotate: a,
        tabIndex: i,
        onClick: l,
        twoToneColor: s,
        ...c
      } = e,
      { prefixCls: u = 'anticon', rootClassName: m } = ei.useContext(Tl),
      f = P(
        m,
        u,
        {
          [`${u}-${r.name}`]: !!r.name,
          [`${u}-spin`]: !!o || r.name === 'loading'
        },
        n
      ),
      d = i
    d === void 0 && l && (d = -1)
    let b = a
        ? { msTransform: `rotate(${a}deg)`, transform: `rotate(${a}deg)` }
        : void 0,
      [v, x] = Em(s)
    return ei.createElement(
      'span',
      Vy({ role: 'img', 'aria-label': r.name }, c, {
        ref: t,
        tabIndex: d,
        onClick: l,
        className: f
      }),
      ei.createElement(xc, {
        icon: r,
        primaryColor: v,
        secondaryColor: x,
        style: b
      })
    )
  })
  Uy.getTwoToneColor = SR
  Uy.setTwoToneColor = Hy
  var xR = Uy
  var iN = (e) => e != null,
    ER = (e) => iN(e) && e !== !1 && e !== ''
  var Al = (e) => e !== null && typeof e == 'object',
    Mr = (e) => typeof e == 'function'
  var By = T(O())
  function lN() {}
  var { resetWarned: IH } = Ke
  var CR = By.createContext({}),
    Rm = () => {
      let e = () => {}
      return ((e.deprecated = lN), e)
    }
  var Ml = T(O())
  var sN = {
      items_per_page: '/ page',
      jump_to: 'Go to',
      jump_to_confirm: 'confirm',
      page: 'Page',
      prev_page: 'Previous Page',
      next_page: 'Next Page',
      prev_5: 'Previous 5 Pages',
      next_5: 'Next 5 Pages',
      prev_3: 'Previous 3 Pages',
      next_3: 'Next 3 Pages',
      page_size: 'Page Size'
    },
    RR = sN
  var TR = {
    yearFormat: 'YYYY',
    dayFormat: 'D',
    cellMeridiemFormat: 'A',
    monthBeforeYear: !0
  }
  function Ec(e) {
    '@babel/helpers - typeof'
    return (
      (Ec =
        typeof Symbol == 'function' && typeof Symbol.iterator == 'symbol'
          ? function (t) {
              return typeof t
            }
          : function (t) {
              return t &&
                typeof Symbol == 'function' &&
                t.constructor === Symbol &&
                t !== Symbol.prototype
                ? 'symbol'
                : typeof t
            }),
      Ec(e)
    )
  }
  function AR(e, t) {
    var n = Object.keys(e)
    if (Object.getOwnPropertySymbols) {
      var r = Object.getOwnPropertySymbols(e)
      ;(t &&
        (r = r.filter(function (o) {
          return Object.getOwnPropertyDescriptor(e, o).enumerable
        })),
        n.push.apply(n, r))
    }
    return n
  }
  function OR(e) {
    for (var t = 1; t < arguments.length; t++) {
      var n = arguments[t] != null ? arguments[t] : {}
      t % 2
        ? AR(Object(n), !0).forEach(function (r) {
            cN(e, r, n[r])
          })
        : Object.getOwnPropertyDescriptors
          ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n))
          : AR(Object(n)).forEach(function (r) {
              Object.defineProperty(e, r, Object.getOwnPropertyDescriptor(n, r))
            })
    }
    return e
  }
  function cN(e, t, n) {
    return (
      (t = uN(t)),
      t in e
        ? Object.defineProperty(e, t, {
            value: n,
            enumerable: !0,
            configurable: !0,
            writable: !0
          })
        : (e[t] = n),
      e
    )
  }
  function uN(e) {
    var t = fN(e, 'string')
    return Ec(t) == 'symbol' ? t : String(t)
  }
  function fN(e, t) {
    if (Ec(e) != 'object' || !e) return e
    var n = e[Symbol.toPrimitive]
    if (n !== void 0) {
      var r = n.call(e, t || 'default')
      if (Ec(r) != 'object') return r
      throw new TypeError('@@toPrimitive must return a primitive value.')
    }
    return (t === 'string' ? String : Number)(e)
  }
  var mN = OR(
      OR({}, TR),
      {},
      {
        locale: 'en_US',
        today: 'Today',
        now: 'Now',
        backToToday: 'Back to today',
        ok: 'OK',
        clear: 'Clear',
        week: 'Week',
        month: 'Month',
        year: 'Year',
        timeSelect: 'select time',
        dateSelect: 'select date',
        weekSelect: 'Choose a week',
        monthSelect: 'Choose a month',
        yearSelect: 'Choose a year',
        decadeSelect: 'Choose a decade',
        previousMonth: 'Previous month (PageUp)',
        nextMonth: 'Next month (PageDown)',
        previousYear: 'Last year (Control + left)',
        nextYear: 'Next year (Control + right)',
        previousDecade: 'Last decade',
        nextDecade: 'Next decade',
        previousCentury: 'Last century',
        nextCentury: 'Next century'
      }
    ),
    MR = mN
  var dN = {
      placeholder: 'Select time',
      rangePlaceholder: ['Start time', 'End time']
    },
    Tm = dN
  var pN = {
      lang: {
        placeholder: 'Select date',
        yearPlaceholder: 'Select year',
        quarterPlaceholder: 'Select quarter',
        monthPlaceholder: 'Select month',
        weekPlaceholder: 'Select week',
        rangePlaceholder: ['Start date', 'End date'],
        rangeYearPlaceholder: ['Start year', 'End year'],
        rangeQuarterPlaceholder: ['Start quarter', 'End quarter'],
        rangeMonthPlaceholder: ['Start month', 'End month'],
        rangeWeekPlaceholder: ['Start week', 'End week'],
        ...MR
      },
      timePickerLocale: { ...Tm }
    },
    Am = pN
  var _R = Am
  var En = '${label} is not a valid ${type}',
    hN = {
      locale: 'en',
      Pagination: RR,
      DatePicker: Am,
      TimePicker: Tm,
      Calendar: _R,
      global: {
        placeholder: 'Please select',
        close: 'Close',
        sortable: 'sortable',
        show: 'Show',
        hide: 'Hide'
      },
      Table: {
        filterTitle: 'Filter menu',
        filterConfirm: 'OK',
        filterReset: 'Reset',
        filterEmptyText: 'No filters',
        filterCheckAll: 'Select all items',
        filterSearchPlaceholder: 'Search in filters',
        emptyText: 'No data',
        selectAll: 'Select current page',
        selectInvert: 'Invert current page',
        selectNone: 'Clear all data',
        selectionAll: 'Select all data',
        sortTitle: 'Sort',
        expand: 'Expand row',
        collapse: 'Collapse row',
        triggerDesc: 'Click to sort descending',
        triggerAsc: 'Click to sort ascending',
        cancelSort: 'Click to cancel sorting'
      },
      Tour: { Next: 'Next', Previous: 'Previous', Finish: 'Finish' },
      Modal: { okText: 'OK', cancelText: 'Cancel', justOkText: 'OK' },
      Popconfirm: { okText: 'OK', cancelText: 'Cancel' },
      Transfer: {
        titles: ['', ''],
        searchPlaceholder: 'Search here',
        itemUnit: 'item',
        itemsUnit: 'items',
        remove: 'Remove',
        selectCurrent: 'Select current page',
        removeCurrent: 'Remove current page',
        selectAll: 'Select all data',
        deselectAll: 'Deselect all data',
        removeAll: 'Remove all data',
        selectInvert: 'Invert current page'
      },
      Upload: {
        uploading: 'Uploading...',
        removeFile: 'Remove file',
        uploadError: 'Upload error',
        previewFile: 'Preview file',
        downloadFile: 'Download file'
      },
      Empty: { description: 'No data' },
      Icon: { icon: 'icon' },
      Text: {
        edit: 'Edit',
        copy: 'Copy',
        copied: 'Copied',
        expand: 'Expand',
        collapse: 'Collapse'
      },
      Form: {
        optional: '(optional)',
        defaultValidateMessages: {
          default: 'Field validation error for ${label}',
          required: 'Please enter ${label}',
          enum: '${label} must be one of [${enum}]',
          whitespace: '${label} cannot be a blank character',
          date: {
            format: '${label} date format is invalid',
            parse: '${label} cannot be converted to a date',
            invalid: '${label} is an invalid date'
          },
          types: {
            string: En,
            method: En,
            array: En,
            object: En,
            number: En,
            date: En,
            boolean: En,
            integer: En,
            float: En,
            regexp: En,
            email: En,
            url: En,
            hex: En
          },
          string: {
            len: '${label} must be ${len} characters',
            min: '${label} must be at least ${min} characters',
            max: '${label} must be up to ${max} characters',
            range: '${label} must be between ${min}-${max} characters'
          },
          number: {
            len: '${label} must be equal to ${len}',
            min: '${label} must be minimum ${min}',
            max: '${label} must be maximum ${max}',
            range: '${label} must be between ${min}-${max}'
          },
          array: {
            len: 'Must be ${len} ${label}',
            min: 'At least ${min} ${label}',
            max: 'At most ${max} ${label}',
            range: 'The amount of ${label} must be between ${min}-${max}'
          },
          pattern: {
            mismatch: '${label} does not match the pattern ${pattern}'
          }
        }
      },
      QRCode: {
        expired: 'QR code expired',
        refresh: 'Refresh',
        scanned: 'Scanned'
      },
      ColorPicker: {
        presetEmpty: 'Empty',
        transparent: 'Transparent',
        singleColor: 'Single',
        gradientColor: 'Gradient'
      }
    },
    Ol = hN
  var jy = { ...Ol.Modal },
    Om = [],
    wR = () => Om.reduce((e, t) => ({ ...e, ...t }), Ol.Modal)
  function NR(e) {
    if (e) {
      let t = { ...e }
      return (
        Om.push(t),
        (jy = wR()),
        () => {
          ;((Om = Om.filter((n) => n !== t)), (jy = wR()))
        }
      )
    }
    jy = { ...Ol.Modal }
  }
  var zR = T(O()),
    gN = (0, zR.createContext)(void 0),
    Mm = gN
  var DR = 'internalMark',
    yN = (e) => {
      let { locale: t = {}, children: n, _ANT_MARK__: r } = e
      Ml.useEffect(() => NR(t?.Modal), [t])
      let o = Ml.useMemo(() => ({ ...t, exist: !0 }), [t])
      return Ml.createElement(Mm.Provider, { value: o }, n)
    },
    LR = yN
  function Cc(e, t) {
    ;(t == null || t > e.length) && (t = e.length)
    for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n]
    return r
  }
  function HR(e) {
    if (Array.isArray(e)) return Cc(e)
  }
  function VR(e) {
    if (
      (typeof Symbol < 'u' && e[Symbol.iterator] != null) ||
      e['@@iterator'] != null
    )
      return Array.from(e)
  }
  function _m(e, t) {
    if (e) {
      if (typeof e == 'string') return Cc(e, t)
      var n = {}.toString.call(e).slice(8, -1)
      return (
        n === 'Object' && e.constructor && (n = e.constructor.name),
        n === 'Map' || n === 'Set'
          ? Array.from(e)
          : n === 'Arguments' ||
              /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n)
            ? Cc(e, t)
            : void 0
      )
    }
  }
  function UR() {
    throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)
  }
  function co(e) {
    return HR(e) || VR(e) || _m(e) || UR()
  }
  var UT = T(O())
  var d0 = T(O())
  function vN(e) {
    for (var t = 0, n, r = 0, o = e.length; o >= 4; ++r, o -= 4)
      ((n =
        (e.charCodeAt(r) & 255) |
        ((e.charCodeAt(++r) & 255) << 8) |
        ((e.charCodeAt(++r) & 255) << 16) |
        ((e.charCodeAt(++r) & 255) << 24)),
        (n = (n & 65535) * 1540483477 + (((n >>> 16) * 59797) << 16)),
        (n ^= n >>> 24),
        (t =
          ((n & 65535) * 1540483477 + (((n >>> 16) * 59797) << 16)) ^
          ((t & 65535) * 1540483477 + (((t >>> 16) * 59797) << 16))))
    switch (o) {
      case 3:
        t ^= (e.charCodeAt(r + 2) & 255) << 16
      case 2:
        t ^= (e.charCodeAt(r + 1) & 255) << 8
      case 1:
        ;((t ^= e.charCodeAt(r) & 255),
          (t = (t & 65535) * 1540483477 + (((t >>> 16) * 59797) << 16)))
    }
    return (
      (t ^= t >>> 13),
      (t = (t & 65535) * 1540483477 + (((t >>> 16) * 59797) << 16)),
      ((t ^ (t >>> 15)) >>> 0).toString(36)
    )
  }
  var ua = vN
  var KR = T(O())
  var Nm = T(O())
  function wm(e) {
    return e.join('%')
  }
  var BR = 0,
    $y = class {
      instanceId
      constructor(t) {
        this.instanceId = t
      }
      cache = new Map()
      updateTimes = new Map()
      extracted = new Set()
      get(t) {
        return this.opGet(wm(t))
      }
      opGet(t) {
        return this.cache.get(t) || null
      }
      update(t, n) {
        return this.opUpdate(wm(t), n)
      }
      opUpdate(t, n) {
        let r = this.cache.get(t),
          o = n(r)
        o === null
          ? (this.cache.delete(t), this.updateTimes.delete(t))
          : (this.cache.set(t, o), this.updateTimes.set(t, BR), (BR += 1))
      }
    },
    jR = $y
  var ti = 'data-token-hash',
    kt = 'data-css-hash'
  var _r = '__cssinjs_instance__'
  function $R() {
    let e = Math.random().toString(12).slice(2)
    if (typeof document < 'u' && document.head && document.body) {
      let t = document.body.querySelectorAll(`style[${kt}]`) || [],
        { firstChild: n } = document.head
      Array.from(t).forEach((o) => {
        ;((o[_r] ||= e), o[_r] === e && document.head.insertBefore(o, n))
      })
      let r = {}
      Array.from(document.querySelectorAll(`style[${kt}]`)).forEach((o) => {
        let a = o.getAttribute(kt)
        r[a] ? o[_r] === e && o.parentNode?.removeChild(o) : (r[a] = !0)
      })
    }
    return new jR(e)
  }
  var bN = Nm.createContext({
    hashPriority: 'low',
    cache: $R(),
    defaultCache: !0,
    autoPrefix: !1
  })
  var cr = bN
  var xN = 'CALC_UNIT',
    FV = new RegExp(xN, 'g')
  function EN(e, t) {
    if (e.length !== t.length) return !1
    for (let n = 0; n < e.length; n++) if (e[n] !== t[n]) return !1
    return !0
  }
  var _l = class e {
    static MAX_CACHE_SIZE = 20
    static MAX_CACHE_OFFSET = 5
    cache
    keys
    cacheCallTimes
    constructor() {
      ;((this.cache = new Map()), (this.keys = []), (this.cacheCallTimes = 0))
    }
    size() {
      return this.keys.length
    }
    internalGet(t, n = !1) {
      let r = { map: this.cache }
      return (
        t.forEach((o) => {
          r ? (r = r?.map?.get(o)) : (r = void 0)
        }),
        r?.value && n && (r.value[1] = this.cacheCallTimes++),
        r?.value
      )
    }
    get(t) {
      return this.internalGet(t, !0)?.[0]
    }
    has(t) {
      return !!this.internalGet(t)
    }
    set(t, n) {
      if (!this.has(t)) {
        if (this.size() + 1 > e.MAX_CACHE_SIZE + e.MAX_CACHE_OFFSET) {
          let [o] = this.keys.reduce(
            (a, i) => {
              let [, l] = a
              return this.internalGet(i)[1] < l
                ? [i, this.internalGet(i)[1]]
                : a
            },
            [this.keys[0], this.cacheCallTimes]
          )
          this.delete(o)
        }
        this.keys.push(t)
      }
      let r = this.cache
      t.forEach((o, a) => {
        if (a === t.length - 1) r.set(o, { value: [n, this.cacheCallTimes++] })
        else {
          let i = r.get(o)
          ;(i ? i.map || (i.map = new Map()) : r.set(o, { map: new Map() }),
            (r = r.get(o).map))
        }
      })
    }
    deleteByPath(t, n) {
      let r = t.get(n[0])
      if (n.length === 1)
        return (
          r.map ? t.set(n[0], { map: r.map }) : t.delete(n[0]),
          r.value?.[0]
        )
      let o = this.deleteByPath(r.map, n.slice(1))
      return ((!r.map || r.map.size === 0) && !r.value && t.delete(n[0]), o)
    }
    delete(t) {
      if (this.has(t))
        return (
          (this.keys = this.keys.filter((n) => !EN(n, t))),
          this.deleteByPath(this.cache, t)
        )
    }
  }
  var PR = 0,
    uo = class {
      derivatives
      id
      constructor(t) {
        ;((this.derivatives = Array.isArray(t) ? t : [t]),
          (this.id = PR),
          t.length === 0 && (t.length > 0, void 0),
          (PR += 1))
      }
      getDerivativeToken(t) {
        return this.derivatives.reduce((n, r) => r(t, n), void 0)
      }
    }
  var Py = new _l()
  function fa(e) {
    let t = Array.isArray(e) ? e : [e]
    return (Py.has(t) || Py.set(t, new uo(t)), Py.get(t))
  }
  var RN = new WeakMap(),
    qy = {}
  function kR(e, t) {
    let n = RN
    for (let r = 0; r < t.length; r += 1) {
      let o = t[r]
      ;(n.has(o) || n.set(o, new WeakMap()), (n = n.get(o)))
    }
    return (n.has(qy) || n.set(qy, e()), n.get(qy))
  }
  var qR = new WeakMap()
  function wl(e) {
    let t = qR.get(e) || ''
    return (
      t ||
        (Object.keys(e).forEach((n) => {
          let r = e[n]
          ;((t += n),
            r instanceof uo
              ? (t += r.id)
              : r && typeof r == 'object'
                ? (t += wl(r))
                : (t += r))
        }),
        (t = ua(t)),
        qR.set(e, t)),
      t
    )
  }
  function FR(e, t) {
    return ua(`${t}_${wl(e)}`)
  }
  var hU = `random-${Date.now()}-${Math.random()}`.replace(/\./g, '')
  var Rc = we()
  function an(e) {
    return typeof e == 'number' ? `${e}px` : e
  }
  function ma(e, t, n, r = {}, o = !1) {
    if (o) return e
    let a = { ...r, [ti]: t, [kt]: n }
    return `<style ${Object.keys(a)
      .map((l) => {
        let s = a[l]
        return s ? `${l}="${s}"` : null
      })
      .filter((l) => l)
      .join(' ')}>${e}</style>`
  }
  function zm(e) {
    let { hashCls: t, hashPriority: n = 'low' } = e || {}
    if (!t) return ''
    let r = `.${t}`
    return n === 'low' ? `:where(${r})` : r
  }
  var XR = (e) => e != null
  function Nl(e, t) {
    let n = typeof t == 'function' ? t() : t
    return n ? { ...e, csp: { ...e.csp, nonce: n } } : e
  }
  var zl = (e, t = '') =>
      `--${t ? `${t}-` : ''}${e}`
        .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
        .replace(/([A-Z]+)([A-Z][a-z0-9]+)/g, '$1-$2')
        .replace(/([a-z])([A-Z0-9])/g, '$1-$2')
        .toLowerCase(),
    TN = (e, t, n) => {
      let { hashCls: r, hashPriority: o = 'low', scope: a } = n || {}
      if (!Object.keys(e).length) return ''
      let i = `${zm({ hashCls: r, hashPriority: o })}.${t}`,
        l = [a].flat().filter(Boolean)
      return `${l.length ? l.map((c) => `${i}.${c}`).join(', ') : i}{${Object.entries(
        e
      )
        .map(([c, u]) => `${c}:${u};`)
        .join('')}}`
    },
    Dm = (e, t, n) => {
      let {
          hashCls: r,
          hashPriority: o = 'low',
          prefix: a,
          unitless: i,
          ignore: l,
          preserve: s
        } = n || {},
        c = {},
        u = {}
      return (
        Object.entries(e).forEach(([m, f]) => {
          if (s?.[m]) u[m] = f
          else if ((typeof f == 'string' || typeof f == 'number') && !l?.[m]) {
            let d = zl(m, a)
            ;((c[d] = typeof f == 'number' && !i?.[m] ? `${f}px` : String(f)),
              (u[m] = `var(${d})`))
          }
        }),
        [u, TN(c, t, { scope: n?.scope, hashCls: r, hashPriority: o })]
      )
    }
  var Hm = T(O()),
    GR = T(O())
  function AN() {
    return !1
  }
  var YR = AN
  var Lm = new Map()
  function ni(e, t, n, r, o) {
    let { cache: a } = Hm.useContext(cr),
      i = [e, ...t],
      l = wm(i),
      s = YR(),
      c = (f) => {
        a.opUpdate(l, (d) => {
          let [b = 0, v] = d || [void 0, void 0],
            p = v || n(),
            h = [b, p]
          return f ? f(h) : h
        })
      }
    Hm.useMemo(() => {
      c()
    }, [l])
    let m = a.opGet(l)[1]
    return (
      (0, GR.useInsertionEffect)(
        () => (
          c(([f, d]) => [f + 1, d]),
          Lm.has(l) ||
            (o?.(m),
            Lm.set(l, !0),
            Promise.resolve().then(() => {
              Lm.delete(l)
            })),
          () => {
            a.opUpdate(l, (f) => {
              let [d = 0, b] = f || []
              return d - 1 === 0 ? (r?.(b, !1), Lm.delete(l), null) : [d - 1, b]
            })
          }
        ),
        [l]
      ),
      m
    )
  }
  var ON = {},
    MN = 'css',
    ri = new Map()
  function _N(e) {
    ri.set(e, (ri.get(e) || 0) + 1)
  }
  function wN(e, t) {
    typeof document < 'u' &&
      document.querySelectorAll(`style[${ti}="${e}"]`).forEach((r) => {
        r[_r] === t && r.parentNode?.removeChild(r)
      })
  }
  var NN = -1
  function zN(e, t) {
    ri.set(e, (ri.get(e) || 0) - 1)
    let n = new Set()
    ;(ri.forEach((r, o) => {
      r <= 0 && n.add(o)
    }),
      ri.size - n.size > NN &&
        n.forEach((r) => {
          ;(wN(r, t), ri.delete(r))
        }))
  }
  var QR = (e, t, n, r) => {
      let a = { ...n.getDerivativeToken(e), ...t }
      return (r && (a = r(a)), a)
    },
    ky = 'token'
  function Vm(e, t, n) {
    let {
        cache: { instanceId: r },
        container: o,
        hashPriority: a
      } = (0, KR.useContext)(cr),
      {
        salt: i = '',
        override: l = ON,
        formatToken: s,
        getComputedToken: c,
        cssVar: u,
        nonce: m
      } = n,
      f = kR(() => Object.assign({}, ...t), t),
      d = wl(f),
      b = wl(l),
      v = wl(u)
    return ni(
      ky,
      [i, e.id, d, b, v],
      () => {
        let p = c ? c(f, l, e) : QR(f, l, e, s),
          h = { ...p },
          g = `${i}_${u.prefix}`,
          y = ua(g),
          S = `${MN}-${y}`
        h._tokenKey = FR(h, g)
        let [R, E] = Dm(p, u.key, {
          prefix: u.prefix,
          ignore: u.ignore,
          unitless: u.unitless,
          preserve: u.preserve,
          hashPriority: a,
          hashCls: u.hashed ? S : void 0
        })
        return ((R._hashId = y), _N(u.key), [R, S, h, E, u.key])
      },
      ([, , , , p]) => {
        zN(p, r)
      },
      ([, , , p, h]) => {
        if (!p) return
        let g = { mark: kt, prepend: 'queue', attachTo: o, priority: -999 }
        g = Nl(g, m)
        let y = Ht(p, ua(`css-var-${h}`), g)
        ;((y[_r] = r), y.setAttribute(ti, h))
      }
    )
  }
  var ZR = (e, t, n) => {
    let [, , r, o, a] = e,
      { plain: i } = n || {}
    if (!o) return null
    let l = r._tokenKey,
      s = -999,
      c = { 'data-rc-order': 'prependQueue', 'data-rc-priority': `${s}` },
      u = ma(o, a, l, c, i)
    return [s, l, u]
  }
  var CT = T(O())
  var ST = T(O())
  var DN = {
      animationIterationCount: 1,
      borderImageOutset: 1,
      borderImageSlice: 1,
      borderImageWidth: 1,
      boxFlex: 1,
      boxFlexGroup: 1,
      boxOrdinalGroup: 1,
      columnCount: 1,
      columns: 1,
      flex: 1,
      flexGrow: 1,
      flexPositive: 1,
      flexShrink: 1,
      flexNegative: 1,
      flexOrder: 1,
      gridRow: 1,
      gridRowEnd: 1,
      gridRowSpan: 1,
      gridRowStart: 1,
      gridColumn: 1,
      gridColumnEnd: 1,
      gridColumnSpan: 1,
      gridColumnStart: 1,
      msGridRow: 1,
      msGridRowSpan: 1,
      msGridColumn: 1,
      msGridColumnSpan: 1,
      fontWeight: 1,
      lineHeight: 1,
      opacity: 1,
      order: 1,
      orphans: 1,
      tabSize: 1,
      widows: 1,
      zIndex: 1,
      zoom: 1,
      WebkitLineClamp: 1,
      fillOpacity: 1,
      floodOpacity: 1,
      stopOpacity: 1,
      strokeDasharray: 1,
      strokeDashoffset: 1,
      strokeMiterlimit: 1,
      strokeOpacity: 1,
      strokeWidth: 1
    },
    Fy = DN
  var ve = '-ms-',
    oi = '-moz-',
    te = '-webkit-',
    Um = 'comm',
    Dl = 'rule',
    Ll = 'decl'
  var WR = '@import'
  var IR = '@namespace',
    Bm = '@keyframes'
  var JR = '@layer'
  var eT = Math.abs,
    ai = String.fromCharCode,
    Tc = Object.assign
  function tT(e, t) {
    return Ue(e, 0) ^ 45
      ? (((((((t << 2) ^ Ue(e, 0)) << 2) ^ Ue(e, 1)) << 2) ^ Ue(e, 2)) << 2) ^
          Ue(e, 3)
      : 0
  }
  function jm(e) {
    return e.trim()
  }
  function ur(e, t) {
    return (e = t.exec(e)) ? e[0] : e
  }
  function q(e, t, n) {
    return e.replace(t, n)
  }
  function $m(e, t) {
    return e.indexOf(t)
  }
  function Ue(e, t) {
    return e.charCodeAt(t) | 0
  }
  function fr(e, t, n) {
    return e.slice(t, n)
  }
  function Vt(e) {
    return e.length
  }
  function Pm(e) {
    return e.length
  }
  function ii(e, t) {
    return (t.push(e), e)
  }
  function nT(e, t) {
    return e.map(t).join('')
  }
  function Xy(e, t) {
    return e.filter(function (n) {
      return !ur(n, t)
    })
  }
  var qm = 1,
    Hl = 1,
    rT = 0,
    Gn = 0,
    rt = 0,
    Ul = ''
  function Ac(e, t, n, r, o, a, i, l) {
    return {
      value: e,
      root: t,
      parent: n,
      type: r,
      props: o,
      children: a,
      line: qm,
      column: Hl,
      length: i,
      return: '',
      siblings: l
    }
  }
  function fo(e, t) {
    return Tc(
      Ac('', null, null, '', null, null, 0, e.siblings),
      e,
      { length: -e.length },
      t
    )
  }
  function li(e) {
    for (; e.root; ) e = fo(e.root, { children: [e] })
    ii(e, e.siblings)
  }
  function oT() {
    return rt
  }
  function aT() {
    return (
      (rt = Gn > 0 ? Ue(Ul, --Gn) : 0),
      Hl--,
      rt === 10 && ((Hl = 1), qm--),
      rt
    )
  }
  function Kn() {
    return (
      (rt = Gn < rT ? Ue(Ul, Gn++) : 0),
      Hl++,
      rt === 10 && ((Hl = 1), qm++),
      rt
    )
  }
  function mo() {
    return Ue(Ul, Gn)
  }
  function Oc() {
    return Gn
  }
  function km(e, t) {
    return fr(Ul, e, t)
  }
  function Vl(e) {
    switch (e) {
      case 0:
      case 9:
      case 10:
      case 13:
      case 32:
        return 5
      case 33:
      case 43:
      case 44:
      case 47:
      case 62:
      case 64:
      case 126:
      case 59:
      case 123:
      case 125:
        return 4
      case 58:
        return 3
      case 34:
      case 39:
      case 40:
      case 91:
        return 2
      case 41:
      case 93:
        return 1
    }
    return 0
  }
  function iT(e) {
    return ((qm = Hl = 1), (rT = Vt((Ul = e))), (Gn = 0), [])
  }
  function lT(e) {
    return ((Ul = ''), e)
  }
  function Fm(e) {
    return jm(km(Gn - 1, Yy(e === 91 ? e + 2 : e === 40 ? e + 1 : e)))
  }
  function sT(e) {
    for (; (rt = mo()) && rt < 33; ) Kn()
    return Vl(e) > 2 || Vl(rt) > 3 ? '' : ' '
  }
  function cT(e, t) {
    for (
      ;
      --t &&
      Kn() &&
      !(rt < 48 || rt > 102 || (rt > 57 && rt < 65) || (rt > 70 && rt < 97));
    );
    return km(e, Oc() + (t < 6 && mo() == 32 && Kn() == 32))
  }
  function Yy(e) {
    for (; Kn(); )
      switch (rt) {
        case e:
          return Gn
        case 34:
        case 39:
          e !== 34 && e !== 39 && Yy(rt)
          break
        case 40:
          e === 41 && Yy(e)
          break
        case 92:
          Kn()
          break
      }
    return Gn
  }
  function uT(e, t) {
    for (; Kn() && e + rt !== 57; ) if (e + rt === 84 && mo() === 47) break
    return '/*' + km(t, Gn - 1) + '*' + ai(e === 47 ? e : Kn())
  }
  function fT(e) {
    for (; !Vl(mo()); ) Kn()
    return km(e, Gn)
  }
  function Gy(e) {
    return lT(Xm('', null, null, null, [''], (e = iT(e)), 0, [0], e))
  }
  function Xm(e, t, n, r, o, a, i, l, s) {
    for (
      var c = 0,
        u = 0,
        m = i,
        f = 0,
        d = 0,
        b = 0,
        v = 1,
        x = 1,
        p = 1,
        h = 0,
        g = 0,
        y = '',
        S = o,
        R = a,
        E = r,
        C = y;
      x;
    )
      switch (((b = g), (g = Kn()))) {
        case 40:
          b != 108 && Ue(C, m - 1) == 58 ? (h++, (C += '(')) : (C += Fm(g))
          break
        case 41:
          ;(h--, (C += ')'))
          break
        case 34:
        case 39:
        case 91:
          C += Fm(g)
          break
        case 9:
        case 10:
        case 13:
        case 32:
          if (h > 0) {
            C += ai(g)
            break
          }
          C += sT(b)
          break
        case 92:
          C += cT(Oc() - 1, 7)
          continue
        case 47:
          switch (mo()) {
            case 42:
            case 47:
              ;(ii(LN(uT(Kn(), Oc()), t, n, s), s),
                (Vl(b || 1) == 5 || Vl(mo() || 1) == 5) &&
                  Vt(C) &&
                  fr(C, -1, void 0) !== ' ' &&
                  (C += ' '))
              break
            default:
              C += '/'
          }
          break
        case 123 * v:
          l[c++] = Vt(C) * p
        case 125 * v:
        case 59:
        case 0:
          if (h > 0 && g) {
            C += ai(g)
            break
          }
          switch (g) {
            case 0:
            case 125:
              x = 0
            case 59 + u:
              ;(p == -1 && (C = q(C, /\f/g, '')),
                d > 0 &&
                  (Vt(C) - m || v === 0) &&
                  ii(
                    d > 32
                      ? dT(C + ';', r, n, m - 1, s)
                      : dT(q(C, ' ', '') + ';', r, n, m - 2, s),
                    s
                  ))
              break
            case 59:
              C += ';'
            default:
              if (
                (ii(
                  (E = mT(C, t, n, c, u, o, l, y, (S = []), (R = []), m, a)),
                  a
                ),
                g === 123)
              )
                if (u === 0) Xm(C, t, E, E, S, a, m, l, R)
                else {
                  switch (f) {
                    case 99:
                      if (Ue(C, 3) === 110) break
                    case 108:
                      if (Ue(C, 2) === 97) break
                    default:
                      u = 0
                    case 100:
                    case 109:
                    case 115:
                  }
                  u
                    ? Xm(
                        e,
                        E,
                        E,
                        r &&
                          ii(mT(e, E, E, 0, 0, o, l, y, o, (S = []), m, R), R),
                        o,
                        R,
                        m,
                        l,
                        r ? S : R
                      )
                    : Xm(C, E, E, E, [''], R, 0, l, R)
                }
          }
          ;((c = u = d = 0), (v = p = 1), (y = C = ''), (m = i))
          break
        case 58:
          ;((m = 1 + Vt(C)), (d = b))
        default:
          if (v < 1) {
            if (g == 123) --v
            else if (g == 125 && v++ == 0 && aT() == 125) continue
          }
          switch (((C += ai(g)), g * v)) {
            case 38:
              p = u > 0 ? 1 : ((C += '\f'), -1)
              break
            case 44:
              if (h > 0) break
              ;((l[c++] = (Vt(C) - 1) * p), (p = 1))
              break
            case 64:
              ;(mo() === 45 && (C += Fm(Kn())),
                (f = mo()),
                (u = m = Vt((y = C += fT(Oc())))),
                g++)
              break
            case 45:
              b === 45 && Vt(C) == 2 && (v = 0)
          }
      }
    return a
  }
  function mT(e, t, n, r, o, a, i, l, s, c, u, m) {
    for (
      var f = o - 1, d = o === 0 ? a : [''], b = Pm(d), v = 0, x = 0, p = 0;
      v < r;
      ++v
    )
      for (var h = 0, g = fr(e, f + 1, (f = eT((x = i[v])))), y = e; h < b; ++h)
        (y = jm(x > 0 ? d[h] + ' ' + g : q(g, /&\f/g, d[h]))) && (s[p++] = y)
    return Ac(e, t, n, o === 0 ? Dl : l, s, c, u, m)
  }
  function LN(e, t, n, r) {
    return Ac(e, t, n, Um, ai(oT()), fr(e, 2, -2), 0, r)
  }
  function dT(e, t, n, r, o) {
    return Ac(e, t, n, Ll, fr(e, 0, r), fr(e, r + 1, -1), r, o)
  }
  function Ky(e, t, n) {
    switch (tT(e, t)) {
      case 5103:
        return te + 'print-' + e + e
      case 5737:
      case 4201:
      case 3177:
      case 3433:
      case 1641:
      case 4457:
      case 2921:
      case 5572:
      case 6356:
      case 5844:
      case 3191:
      case 6645:
      case 3005:
      case 4215:
      case 6389:
      case 5109:
      case 5365:
      case 5621:
      case 3829:
      case 6391:
      case 5879:
      case 5623:
      case 6135:
      case 4599:
        return te + e + e
      case 4855:
        return (
          te +
          e
            .replace('add', 'source-over')
            .replace('substract', 'source-out')
            .replace('intersect', 'source-in')
            .replace('exclude', 'xor') +
          e
        )
      case 4789:
        return oi + e + e
      case 5349:
      case 4246:
      case 4810:
      case 6968:
      case 2756:
        return te + e + oi + e + ve + e + e
      case 5936:
        switch (Ue(e, t + 11)) {
          case 114:
            return te + e + ve + q(e, /[svh]\w+-[tblr]{2}/, 'tb') + e
          case 108:
            return te + e + ve + q(e, /[svh]\w+-[tblr]{2}/, 'tb-rl') + e
          case 45:
            return te + e + ve + q(e, /[svh]\w+-[tblr]{2}/, 'lr') + e
        }
      case 6828:
      case 4268:
      case 2903:
        return te + e + ve + e + e
      case 6165:
        return te + e + ve + 'flex-' + e + e
      case 5187:
        return (
          te +
          e +
          q(e, /(\w+).+(:[^]+)/, te + 'box-$1$2' + ve + 'flex-$1$2') +
          e
        )
      case 5443:
        return (
          te +
          e +
          ve +
          'flex-item-' +
          q(e, /flex-|-self/g, '') +
          (ur(e, /flex-|baseline/)
            ? ''
            : ve + 'grid-row-' + q(e, /flex-|-self/g, '')) +
          e
        )
      case 4675:
        return (
          te +
          e +
          ve +
          'flex-line-pack' +
          q(e, /align-content|flex-|-self/g, '') +
          e
        )
      case 5548:
        return te + e + ve + q(e, 'shrink', 'negative') + e
      case 5292:
        return te + e + ve + q(e, 'basis', 'preferred-size') + e
      case 6060:
        return (
          te +
          'box-' +
          q(e, '-grow', '') +
          te +
          e +
          ve +
          q(e, 'grow', 'positive') +
          e
        )
      case 4554:
        return te + q(e, /([^-])(transform)/g, '$1' + te + '$2') + e
      case 6187:
        return (
          q(
            q(q(e, /(zoom-|grab)/, te + '$1'), /(image-set)/, te + '$1'),
            e,
            ''
          ) + e
        )
      case 5495:
      case 3959:
        return q(e, /(image-set\([^]*)/, te + '$1$`$1')
      case 4968:
        return (
          q(
            q(e, /(.+:)(flex-)?(.*)/, te + 'box-pack:$3' + ve + 'flex-pack:$3'),
            /space-between/,
            'justify'
          ) +
          te +
          e +
          e
        )
      case 4200:
        if (!ur(e, /flex-|baseline/))
          return ve + 'grid-column-align' + fr(e, t) + e
        break
      case 2592:
      case 3360:
        return ve + q(e, 'template-', '') + e
      case 4384:
      case 3616:
        return n &&
          n.some(function (r, o) {
            return ((t = o), ur(r.props, /grid-\w+-end/))
          })
          ? ~$m(e + (n = n[t].value), 'span')
            ? e
            : ve +
              q(e, '-start', '') +
              e +
              ve +
              'grid-row-span:' +
              (~$m(n, 'span') ? ur(n, /\d+/) : +ur(n, /\d+/) - +ur(e, /\d+/)) +
              ';'
          : ve + q(e, '-start', '') + e
      case 4896:
      case 4128:
        return n &&
          n.some(function (r) {
            return ur(r.props, /grid-\w+-start/)
          })
          ? e
          : ve + q(q(e, '-end', '-span'), 'span ', '') + e
      case 4095:
      case 3583:
      case 4068:
      case 2532:
        return q(e, /(.+)-inline(.+)/, te + '$1$2') + e
      case 8116:
      case 7059:
      case 5753:
      case 5535:
      case 5445:
      case 5701:
      case 4933:
      case 4677:
      case 5533:
      case 5789:
      case 5021:
      case 4765:
        if (Vt(e) - 1 - t > 6)
          switch (Ue(e, t + 1)) {
            case 109:
              if (Ue(e, t + 4) !== 45) break
            case 102:
              return (
                q(
                  e,
                  /(.+:)(.+)-([^]+)/,
                  '$1' +
                    te +
                    '$2-$3$1' +
                    oi +
                    (Ue(e, t + 3) == 108 ? '$3' : '$2-$3')
                ) + e
              )
            case 115:
              return ~$m(e, 'stretch')
                ? Ky(q(e, 'stretch', 'fill-available'), t, n) + e
                : e
          }
        break
      case 5152:
      case 5920:
        return q(
          e,
          /(.+?):(\d+)(\s*\/\s*(span)?\s*(\d+))?(.*)/,
          function (r, o, a, i, l, s, c) {
            return (
              ve +
              o +
              ':' +
              a +
              c +
              (i ? ve + o + '-span:' + (l ? s : +s - +a) + c : '') +
              e
            )
          }
        )
      case 4949:
        if (Ue(e, t + 6) === 121) return q(e, ':', ':' + te) + e
        break
      case 6444:
        switch (Ue(e, Ue(e, 14) === 45 ? 18 : 11)) {
          case 120:
            return (
              q(
                e,
                /(.+:)([^;\s!]+)(;|(\s+)?!.+)?/,
                '$1' +
                  te +
                  (Ue(e, 14) === 45 ? 'inline-' : '') +
                  'box$3$1' +
                  te +
                  '$2$3$1' +
                  ve +
                  '$2box$3'
              ) + e
            )
          case 100:
            return q(e, ':', ':' + ve) + e
        }
        break
      case 5719:
      case 2647:
      case 2135:
      case 3927:
      case 2391:
        return q(e, 'scroll-', 'scroll-snap-') + e
    }
    return e
  }
  function si(e, t) {
    for (var n = '', r = 0; r < e.length; r++) n += t(e[r], r, e, t) || ''
    return n
  }
  function Qy(e, t, n, r) {
    switch (e.type) {
      case JR:
        if (e.children.length) break
      case WR:
      case IR:
      case Ll:
        return (e.return = e.return || e.value)
      case Um:
        return ''
      case Bm:
        return (e.return = e.value + '{' + si(e.children, r) + '}')
      case Dl:
        if (!Vt((e.value = e.props.join(',')))) return ''
    }
    return Vt((n = si(e.children, r)))
      ? (e.return = e.value + '{' + n + '}')
      : ''
  }
  function pT(e) {
    var t = Pm(e)
    return function (n, r, o, a) {
      for (var i = '', l = 0; l < t; l++) i += e[l](n, r, o, a) || ''
      return i
    }
  }
  function hT(e, t, n, r) {
    if (e.length > -1 && !e.return)
      switch (e.type) {
        case Ll:
          e.return = Ky(e.value, e.length, n)
          return
        case Bm:
          return si([fo(e, { value: q(e.value, '@', '@' + te) })], r)
        case Dl:
          if (e.length)
            return nT((n = e.props), function (o) {
              switch (ur(o, (r = /(::plac\w+|:read-\w+)/))) {
                case ':read-only':
                case ':read-write':
                  ;(li(
                    fo(e, { props: [q(o, /:(read-\w+)/, ':' + oi + '$1')] })
                  ),
                    li(fo(e, { props: [o] })),
                    Tc(e, { props: Xy(n, r) }))
                  break
                case '::placeholder':
                  ;(li(
                    fo(e, {
                      props: [q(o, /:(plac\w+)/, ':' + te + 'input-$1')]
                    })
                  ),
                    li(fo(e, { props: [q(o, /:(plac\w+)/, ':' + oi + '$1')] })),
                    li(fo(e, { props: [q(o, /:(plac\w+)/, ve + 'input-$1')] })),
                    li(fo(e, { props: [o] })),
                    Tc(e, { props: Xy(n, r) }))
                  break
              }
              return ''
            })
      }
  }
  var Zy = 'data-ant-cssinjs-cache-path',
    Wy = '_FILE_STYLE__'
  var ci,
    gT = !0
  function jN() {
    if (!ci && ((ci = {}), we())) {
      let e = document.createElement('div')
      ;((e.className = Zy),
        (e.style.position = 'fixed'),
        (e.style.visibility = 'hidden'),
        (e.style.top = '-9999px'),
        document.body.appendChild(e))
      let t = getComputedStyle(e).content || ''
      ;((t = t.replace(/^"/, '').replace(/"$/, '')),
        t.split(';').forEach((r) => {
          let [o, a] = r.split(':')
          ci[o] = a
        }))
      let n = document.querySelector(`style[${Zy}]`)
      ;(n && ((gT = !1), n.parentNode?.removeChild(n)),
        document.body.removeChild(e))
    }
  }
  function yT(e) {
    return (jN(), !!ci[e])
  }
  function vT(e) {
    let t = ci[e],
      n = null
    if (t && we())
      if (gT) n = Wy
      else {
        let r = document.querySelector(`style[${kt}="${ci[e]}"]`)
        r ? (n = r.innerHTML) : delete ci[e]
      }
    return [n, t]
  }
  var $N = '_skip_check_',
    xT = '_multi_value_'
  function Ym(e, t) {
    return (t ? si(Gy(e), pT([hT, Qy])) : si(Gy(e), Qy)).replace(
      /\{%%%\:[^;];}/g,
      ';'
    )
  }
  function PN(e) {
    return typeof e == 'object' && e && ($N in e || xT in e)
  }
  function bT(e, t, n = 'high') {
    if (!t) return e
    let r = zm({ hashCls: t, hashPriority: n })
    return e
      .split(',')
      .map((a) => {
        let i = a.trim().split(/\s+/),
          l = i[0] || '',
          s = l.match(/^\w+/)?.[0] || ''
        return (
          (l = `${s}${r}${l.slice(s.length)}`),
          [l, ...i.slice(1)].join(' ')
        )
      })
      .join(',')
  }
  var Iy = (
    e,
    t = {},
    { root: n, injectHash: r, parentSelectors: o } = {
      root: !0,
      parentSelectors: []
    }
  ) => {
    let {
        hashId: a,
        layer: i,
        path: l,
        hashPriority: s,
        transformers: c = [],
        linters: u = []
      } = t,
      m = '',
      f = {}
    function d(x) {
      let p = x.getName(a)
      if (!f[p]) {
        let [h] = Iy(x.style, t, { root: !1, parentSelectors: o })
        f[p] = `@keyframes ${x.getName(a)}${h}`
      }
    }
    function b(x, p = []) {
      return (
        x.forEach((h) => {
          Array.isArray(h) ? b(h, p) : h && p.push(h)
        }),
        p
      )
    }
    return (
      b(Array.isArray(e) ? e : [e]).forEach((x) => {
        let p = typeof x == 'string' && !n ? {} : x
        if (typeof p == 'string')
          m += `${p}
`
        else if (p._keyframe) d(p)
        else {
          let h = c.reduce((g, y) => y?.visit?.(g) || g, p)
          Object.keys(h).forEach((g) => {
            let y = h[g]
            if (
              typeof y == 'object' &&
              y &&
              (g !== 'animationName' || !y._keyframe) &&
              !PN(y)
            ) {
              let S = !1,
                R = g.trim(),
                E = !1
              ;(n || r) && a
                ? R.startsWith('@')
                  ? (S = !0)
                  : R === '&'
                    ? (R = bT('', a, s))
                    : (R = bT(g, a, s))
                : n && !a && (R === '&' || R === '') && ((R = ''), (E = !0))
              let [C, M] = Iy(y, t, {
                root: E,
                injectHash: S,
                parentSelectors: [...o, R]
              })
              ;((f = { ...f, ...M }), (m += `${R}${C}`))
            } else {
              let S = function (E, C) {
                  let M = E.replace(/[A-Z]/g, (_) => `-${_.toLowerCase()}`),
                    w = C
                  ;(!Fy[E] && typeof w == 'number' && w !== 0 && (w = `${w}px`),
                    E === 'animationName' &&
                      C?._keyframe &&
                      (d(C), (w = C.getName(a))),
                    (m += `${M}:${w};`))
                },
                R = y?.value ?? y
              typeof y == 'object' && y?.[xT] && Array.isArray(R)
                ? R.forEach((E) => {
                    S(g, E)
                  })
                : XR(R) && S(g, R)
            }
          })
        }
      }),
      n
        ? i &&
          (m && (m = `@layer ${i.name} {${m}}`),
          i.dependencies &&
            (f[`@layer ${i.name}`] = i.dependencies.map(
              (x) => `@layer ${x}, ${i.name};`
            ).join(`
`)))
        : (m = `{${m}}`),
      [m, f]
    )
  }
  function Jy(e, t) {
    return ua(`${e.join('%')}${t}`)
  }
  var e0 = 'style'
  function da(e, t) {
    let {
        path: n,
        hashId: r,
        layer: o,
        nonce: a,
        clientOnly: i,
        order: l = 0
      } = e,
      {
        mock: s,
        hashPriority: c,
        container: u,
        transformers: m,
        linters: f,
        cache: d,
        layer: b,
        autoPrefix: v
      } = ST.useContext(cr),
      x = [r || '']
    ;(b && x.push('layer'), x.push(...n))
    let p = Rc
    ni(
      e0,
      x,
      () => {
        let h = x.join('|')
        if (yT(h)) {
          let [C, M] = vT(h)
          if (C) return [C, M, {}, i, l]
        }
        let g = t(),
          [y, S] = Iy(g, {
            hashId: r,
            hashPriority: c,
            layer: b ? o : void 0,
            path: n.join('-'),
            transformers: m,
            linters: f
          }),
          R = Ym(y, v || !1),
          E = Jy(x, R)
        return [R, E, S, i, l]
      },
      (h, g) => {
        let [, y] = h
        g && Rc && rr(y, { mark: kt, attachTo: u })
      },
      (h) => {
        let [g, y, S, , R] = h
        if (p && g !== Wy) {
          let E = {
            mark: kt,
            prepend: b ? !1 : 'queue',
            attachTo: u,
            priority: R
          }
          E = Nl(E, a)
          let C = [],
            M = []
          ;(Object.keys(S).forEach((_) => {
            _.startsWith('@layer') ? C.push(_) : M.push(_)
          }),
            C.forEach((_) => {
              Ht(Ym(S[_], v || !1), `_layer-${_}`, { ...E, prepend: !0 })
            }))
          let w = Ht(g, y, E)
          ;((w[_r] = d.instanceId),
            M.forEach((_) => {
              Ht(Ym(S[_], v || !1), `_effect-${_}`, E)
            }))
        }
      }
    )
  }
  var ET = (e, t, n) => {
    let [r, o, a, i, l] = e,
      { plain: s, autoPrefix: c } = n || {}
    if (i) return null
    let u = r,
      m = { 'data-rc-order': 'prependQueue', 'data-rc-priority': `${l}` }
    return (
      (u = ma(r, void 0, o, m, s)),
      a &&
        Object.keys(a).forEach((f) => {
          if (!t[f]) {
            t[f] = !0
            let d = Ym(a[f], c || !1),
              b = ma(d, void 0, `_effect-${f}`, m, s)
            f.startsWith('@layer') ? (u = b + u) : (u += b)
          }
        }),
      [l, o, u]
    )
  }
  var t0 = 'cssVar',
    qN = (e, t) => {
      let {
          key: n,
          prefix: r,
          unitless: o,
          ignore: a,
          token: i,
          hashId: l,
          scope: s,
          nonce: c
        } = e,
        {
          cache: { instanceId: u },
          container: m,
          hashPriority: f
        } = (0, CT.useContext)(cr),
        { _tokenKey: d } = i,
        b = Array.isArray(s) ? s.join('@@') : s,
        v = [...e.path, n, b, d]
      return ni(
        t0,
        v,
        () => {
          let p = t(),
            [h, g] = Dm(p, n, {
              prefix: r,
              unitless: o,
              ignore: a,
              scope: s,
              hashPriority: f,
              hashCls: l
            }),
            y = Jy(v, g)
          return [h, g, y, n]
        },
        ([, , p]) => {
          Rc && rr(p, { mark: kt, attachTo: m })
        },
        ([, p, h]) => {
          if (!p) return
          let g = { mark: kt, prepend: 'queue', attachTo: m, priority: -999 }
          g = Nl(g, c)
          let y = Ht(p, h, g)
          ;((y[_r] = u), y.setAttribute(ti, n))
        }
      )
    },
    RT = (e, t, n) => {
      let [, r, o, a] = e,
        { plain: i } = n || {}
      if (!r) return null
      let l = -999,
        s = { 'data-rc-order': 'prependQueue', 'data-rc-priority': `${l}` },
        c = ma(r, a, o, s, i)
      return [l, o, c]
    },
    n0 = qN
  var W7 = { [e0]: ET, [ky]: ZR, [t0]: RT }
  var r0 = class {
      name
      style
      constructor(t, n) {
        ;((this.name = t), (this.style = n))
      }
      getName(t = '') {
        return t ? `${t}-${this.name}` : this.name
      }
      _keyframe = !0
    },
    ct = r0
  function Bl(e) {
    return ((e.notSplit = !0), e)
  }
  var eB = {
    inset: ['top', 'right', 'bottom', 'left'],
    insetBlock: ['top', 'bottom'],
    insetBlockStart: ['top'],
    insetBlockEnd: ['bottom'],
    insetInline: ['left', 'right'],
    insetInlineStart: ['left'],
    insetInlineEnd: ['right'],
    marginBlock: ['marginTop', 'marginBottom'],
    marginBlockStart: ['marginTop'],
    marginBlockEnd: ['marginBottom'],
    marginInline: ['marginLeft', 'marginRight'],
    marginInlineStart: ['marginLeft'],
    marginInlineEnd: ['marginRight'],
    paddingBlock: ['paddingTop', 'paddingBottom'],
    paddingBlockStart: ['paddingTop'],
    paddingBlockEnd: ['paddingBottom'],
    paddingInline: ['paddingLeft', 'paddingRight'],
    paddingInlineStart: ['paddingLeft'],
    paddingInlineEnd: ['paddingRight'],
    borderBlock: Bl(['borderTop', 'borderBottom']),
    borderBlockStart: Bl(['borderTop']),
    borderBlockEnd: Bl(['borderBottom']),
    borderInline: Bl(['borderLeft', 'borderRight']),
    borderInlineStart: Bl(['borderLeft']),
    borderInlineEnd: Bl(['borderRight']),
    borderBlockWidth: ['borderTopWidth', 'borderBottomWidth'],
    borderBlockStartWidth: ['borderTopWidth'],
    borderBlockEndWidth: ['borderBottomWidth'],
    borderInlineWidth: ['borderLeftWidth', 'borderRightWidth'],
    borderInlineStartWidth: ['borderLeftWidth'],
    borderInlineEndWidth: ['borderRightWidth'],
    borderBlockStyle: ['borderTopStyle', 'borderBottomStyle'],
    borderBlockStartStyle: ['borderTopStyle'],
    borderBlockEndStyle: ['borderBottomStyle'],
    borderInlineStyle: ['borderLeftStyle', 'borderRightStyle'],
    borderInlineStartStyle: ['borderLeftStyle'],
    borderInlineEndStyle: ['borderRightStyle'],
    borderBlockColor: ['borderTopColor', 'borderBottomColor'],
    borderBlockStartColor: ['borderTopColor'],
    borderBlockEndColor: ['borderBottomColor'],
    borderInlineColor: ['borderLeftColor', 'borderRightColor'],
    borderInlineStartColor: ['borderLeftColor'],
    borderInlineEndColor: ['borderRightColor'],
    borderStartStartRadius: ['borderTopLeftRadius'],
    borderStartEndRadius: ['borderTopRightRadius'],
    borderEndStartRadius: ['borderBottomLeftRadius'],
    borderEndEndRadius: ['borderBottomRightRadius']
  }
  var Gm = T(O()),
    o0 = 'ant',
    _c = 'anticon'
  var kN = (e, t) => t || (e ? `${o0}-${e}` : o0),
    Ft = Gm.createContext({ getPrefixCls: kN, iconPrefixCls: _c }),
    { Consumer: FN } = Ft,
    TT = {}
  function AT(e) {
    let t = Gm.useContext(Ft),
      {
        getPrefixCls: n,
        direction: r,
        getPopupContainer: o,
        renderEmpty: a
      } = t,
      i = t[e]
    return {
      classNames: TT,
      styles: TT,
      ...i,
      getPrefixCls: n,
      direction: r,
      getPopupContainer: o,
      renderEmpty: a
    }
  }
  var OT = '6.4.4'
  var MT = OT
  var LT = T(O())
  var a0 = {
      blue: '#1677FF',
      purple: '#722ED1',
      cyan: '#13C2C2',
      green: '#52C41A',
      magenta: '#EB2F96',
      pink: '#EB2F96',
      red: '#F5222D',
      orange: '#FA8C16',
      yellow: '#FADB14',
      volcano: '#FA541C',
      geekblue: '#2F54EB',
      gold: '#FAAD14',
      lime: '#A0D911'
    },
    XN = {
      ...a0,
      colorPrimary: '#1677ff',
      colorSuccess: '#52c41a',
      colorWarning: '#faad14',
      colorError: '#ff4d4f',
      colorInfo: '#1677ff',
      colorLink: '',
      colorTextBase: '',
      colorBgBase: '',
      fontFamily: `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial,
'Noto Sans', sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol',
'Noto Color Emoji'`,
      fontFamilyCode:
        "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, Courier, monospace",
      fontSize: 14,
      lineWidth: 1,
      lineType: 'solid',
      motionUnit: 0.1,
      motionBase: 0,
      motionEaseOutCirc: 'cubic-bezier(0.08, 0.82, 0.17, 1)',
      motionEaseInOutCirc: 'cubic-bezier(0.78, 0.14, 0.15, 0.86)',
      motionEaseOut: 'cubic-bezier(0.215, 0.61, 0.355, 1)',
      motionEaseInOut: 'cubic-bezier(0.645, 0.045, 0.355, 1)',
      motionEaseOutBack: 'cubic-bezier(0.12, 0.4, 0.29, 1.46)',
      motionEaseInBack: 'cubic-bezier(0.71, -0.46, 0.88, 0.6)',
      motionEaseInQuint: 'cubic-bezier(0.755, 0.05, 0.855, 0.06)',
      motionEaseOutQuint: 'cubic-bezier(0.23, 1, 0.32, 1)',
      borderRadius: 6,
      sizeUnit: 4,
      sizeStep: 4,
      sizePopupArrow: 16,
      controlHeight: 32,
      zIndexBase: 0,
      zIndexPopupBase: 1e3,
      opacityImage: 1,
      wireframe: !1,
      motion: !0
    },
    po = XN
  var ho = [
    'blue',
    'purple',
    'cyan',
    'green',
    'magenta',
    'pink',
    'red',
    'orange',
    'yellow',
    'volcano',
    'geekblue',
    'lime',
    'gold'
  ]
  function i0(
    e,
    { generateColorPalettes: t, generateNeutralColorPalettes: n }
  ) {
    let {
        colorSuccess: r,
        colorWarning: o,
        colorError: a,
        colorInfo: i,
        colorPrimary: l,
        colorBgBase: s,
        colorTextBase: c
      } = e,
      u = t(l),
      m = t(r),
      f = t(o),
      d = t(a),
      b = t(i),
      v = n(s, c),
      x = e.colorLink || e.colorInfo,
      p = t(x),
      h = new Ne(d[1]).mix(new Ne(d[3]), 50).toHexString(),
      g = {}
    return (
      ho.forEach((y) => {
        let S = e[y]
        if (S) {
          let R = t(S)
          ;((g[`${y}Hover`] = R[5]), (g[`${y}Active`] = R[7]))
        }
      }),
      {
        ...v,
        colorPrimaryBg: u[1],
        colorPrimaryBgHover: u[2],
        colorPrimaryBorder: u[3],
        colorPrimaryBorderHover: u[4],
        colorPrimaryHover: u[5],
        colorPrimary: u[6],
        colorPrimaryActive: u[7],
        colorPrimaryTextHover: u[8],
        colorPrimaryText: u[9],
        colorPrimaryTextActive: u[10],
        colorSuccessBg: m[1],
        colorSuccessBgHover: m[2],
        colorSuccessBorder: m[3],
        colorSuccessBorderHover: m[4],
        colorSuccessHover: m[4],
        colorSuccess: m[6],
        colorSuccessActive: m[7],
        colorSuccessTextHover: m[8],
        colorSuccessText: m[9],
        colorSuccessTextActive: m[10],
        colorErrorBg: d[1],
        colorErrorBgHover: d[2],
        colorErrorBgFilledHover: h,
        colorErrorBgActive: d[3],
        colorErrorBorder: d[3],
        colorErrorBorderHover: d[4],
        colorErrorHover: d[5],
        colorError: d[6],
        colorErrorActive: d[7],
        colorErrorTextHover: d[8],
        colorErrorText: d[9],
        colorErrorTextActive: d[10],
        colorWarningBg: f[1],
        colorWarningBgHover: f[2],
        colorWarningBorder: f[3],
        colorWarningBorderHover: f[4],
        colorWarningHover: f[4],
        colorWarning: f[6],
        colorWarningActive: f[7],
        colorWarningTextHover: f[8],
        colorWarningText: f[9],
        colorWarningTextActive: f[10],
        colorInfoBg: b[1],
        colorInfoBgHover: b[2],
        colorInfoBorder: b[3],
        colorInfoBorderHover: b[4],
        colorInfoHover: b[4],
        colorInfo: b[6],
        colorInfoActive: b[7],
        colorInfoTextHover: b[8],
        colorInfoText: b[9],
        colorInfoTextActive: b[10],
        colorLinkHover: p[4],
        colorLink: p[6],
        colorLinkActive: p[7],
        ...g,
        colorBgMask: new Ne('#000').setA(0.45).toRgbString(),
        colorWhite: '#fff'
      }
    )
  }
  var YN = (e) => {
      let t = e,
        n = e,
        r = e,
        o = e
      return (
        e < 6 && e >= 5
          ? (t = e + 1)
          : e < 16 && e >= 6
            ? (t = e + 2)
            : e >= 16 && (t = 16),
        e < 7 && e >= 5
          ? (n = 4)
          : e < 8 && e >= 7
            ? (n = 5)
            : e < 14 && e >= 8
              ? (n = 6)
              : e < 16 && e >= 14
                ? (n = 7)
                : e >= 16 && (n = 8),
        e < 6 && e >= 2 ? (r = 1) : e >= 6 && (r = 2),
        e > 4 && e < 8 ? (o = 4) : e >= 8 && (o = 6),
        {
          borderRadius: e,
          borderRadiusXS: r,
          borderRadiusSM: n,
          borderRadiusLG: t,
          borderRadiusOuter: o
        }
      )
    },
    _T = YN
  function l0(e) {
    let { motionUnit: t, motionBase: n, borderRadius: r, lineWidth: o } = e
    return {
      motionDurationFast: `${(n + t).toFixed(1)}s`,
      motionDurationMid: `${(n + t * 2).toFixed(1)}s`,
      motionDurationSlow: `${(n + t * 3).toFixed(1)}s`,
      lineWidthBold: o + 1,
      ..._T(r)
    }
  }
  var GN = (e) => {
      let { controlHeight: t } = e
      return {
        controlHeightSM: t * 0.75,
        controlHeightXS: t * 0.5,
        controlHeightLG: t * 1.25
      }
    },
    wT = GN
  function KN(e) {
    return (e + 8) / e
  }
  function s0(e) {
    let t = Array.from({ length: 10 }).map((n, r) => {
      let o = r - 1,
        a = e * Math.E ** (o / 5),
        i = r > 1 ? Math.floor(a) : Math.ceil(a)
      return Math.floor(i / 2) * 2
    })
    return ((t[1] = e), t.map((n) => ({ size: n, lineHeight: KN(n) })))
  }
  var QN = (e) => {
      let t = s0(e),
        n = t.map((u) => u.size),
        r = t.map((u) => u.lineHeight),
        o = n[1],
        a = n[0],
        i = n[2],
        l = r[1],
        s = r[0],
        c = r[2]
      return {
        fontSizeSM: a,
        fontSize: o,
        fontSizeLG: i,
        fontSizeXL: n[3],
        fontSizeHeading1: n[6],
        fontSizeHeading2: n[5],
        fontSizeHeading3: n[4],
        fontSizeHeading4: n[3],
        fontSizeHeading5: n[2],
        lineHeight: l,
        lineHeightLG: c,
        lineHeightSM: s,
        fontHeight: Math.round(l * o),
        fontHeightLG: Math.round(c * i),
        fontHeightSM: Math.round(s * a),
        lineHeightHeading1: r[6],
        lineHeightHeading2: r[5],
        lineHeightHeading3: r[4],
        lineHeightHeading4: r[3],
        lineHeightHeading5: r[2]
      }
    },
    NT = QN
  function c0(e) {
    let { sizeUnit: t, sizeStep: n } = e
    return {
      sizeXXL: t * (n + 8),
      sizeXL: t * (n + 4),
      sizeLG: t * (n + 2),
      sizeMD: t * (n + 1),
      sizeMS: t * n,
      size: t * n,
      sizeSM: t * (n - 1),
      sizeXS: t * (n - 2),
      sizeXXS: t * (n - 3)
    }
  }
  var Cn = (e, t) => new Ne(e).setA(t).toRgbString(),
    ui = (e, t) => new Ne(e).darken(t).toHexString()
  var zT = (e) => {
      let t = ca(e)
      return {
        1: t[0],
        2: t[1],
        3: t[2],
        4: t[3],
        5: t[4],
        6: t[5],
        7: t[6],
        8: t[4],
        9: t[5],
        10: t[6]
      }
    },
    DT = (e, t, n) => {
      let r = e || '#fff',
        o = t || '#000'
      return {
        colorBgBase: r,
        colorTextBase: o,
        colorShadow: n || '#000',
        colorText: Cn(o, 0.88),
        colorTextSecondary: Cn(o, 0.65),
        colorTextTertiary: Cn(o, 0.45),
        colorTextQuaternary: Cn(o, 0.25),
        colorFill: Cn(o, 0.15),
        colorFillSecondary: Cn(o, 0.06),
        colorFillTertiary: Cn(o, 0.04),
        colorFillQuaternary: Cn(o, 0.02),
        colorBgSolid: Cn(o, 1),
        colorBgSolidHover: Cn(o, 0.75),
        colorBgSolidActive: Cn(o, 0.95),
        colorBgLayout: ui(r, 4),
        colorBgContainer: ui(r, 0),
        colorBgElevated: ui(r, 0),
        colorBgSpotlight: Cn(o, 0.85),
        colorBgBlur: 'transparent',
        colorBorder: ui(r, 15),
        colorBorderDisabled: ui(r, 15),
        colorBorderSecondary: ui(r, 6)
      }
    }
  function u0(e) {
    ;((bm.pink = bm.magenta), (Sm.pink = Sm.magenta))
    let t = Object.keys(a0)
      .map((n) => {
        let r = e[n] === bm[n] ? Sm[n] : ca(e[n])
        return Array.from({ length: 10 }, () => 1).reduce(
          (o, a, i) => (
            (o[`${n}-${i + 1}`] = r[i]),
            (o[`${n}${i + 1}`] = r[i]),
            o
          ),
          {}
        )
      })
      .reduce((n, r) => ((n = { ...n, ...r }), n), {})
    return {
      ...e,
      ...t,
      ...i0(e, { generateColorPalettes: zT, generateNeutralColorPalettes: DT }),
      ...NT(e.fontSize),
      ...c0(e),
      ...wT(e),
      ...l0(e)
    }
  }
  var ZN = fa(u0),
    wc = ZN
  var Nc = { token: po, override: { override: po }, hashed: !0 },
    zc = LT.default.createContext(Nc)
  function f0(e) {
    return e >= 0 && e <= 255
  }
  function WN(e, t) {
    let { r: n, g: r, b: o, a } = new Ne(e).toRgb()
    if (a < 1) return e
    let { r: i, g: l, b: s } = new Ne(t).toRgb()
    for (let c = 0.01; c <= 1; c += 0.01) {
      let u = Math.round((n - i * (1 - c)) / c),
        m = Math.round((r - l * (1 - c)) / c),
        f = Math.round((o - s * (1 - c)) / c)
      if (f0(u) && f0(m) && f0(f))
        return new Ne({
          r: u,
          g: m,
          b: f,
          a: Math.round(c * 100) / 100
        }).toRgbString()
    }
    return new Ne({ r: n, g: r, b: o, a: 1 }).toRgbString()
  }
  var Dc = WN
  function m0(e) {
    let { override: t, ...n } = e,
      r = { ...t }
    Object.keys(po).forEach((x) => {
      delete r[x]
    })
    let o = { ...n, ...r },
      a = new Ne(o.colorShadow),
      i = a.a,
      l = (x) =>
        a
          .clone()
          .setA(i * x)
          .toRgbString(),
      s = 480,
      c = 576,
      u = 768,
      m = 992,
      f = 1200,
      d = 1600,
      b = 1920
    return (
      o.motion === !1 &&
        ((o.motionDurationFast = '0s'),
        (o.motionDurationMid = '0s'),
        (o.motionDurationSlow = '0s')),
      {
        ...o,
        colorFillContent: o.colorFillSecondary,
        colorFillContentHover: o.colorFill,
        colorFillAlter: o.colorFillQuaternary,
        colorBgContainerDisabled: o.colorFillTertiary,
        colorBorderBg: o.colorBgContainer,
        colorSplit: Dc(o.colorBorderSecondary, o.colorBgContainer),
        colorTextPlaceholder: o.colorTextQuaternary,
        colorTextDisabled: o.colorTextQuaternary,
        colorTextHeading: o.colorText,
        colorTextLabel: o.colorTextSecondary,
        colorTextDescription: o.colorTextTertiary,
        colorTextLightSolid: o.colorWhite,
        colorHighlight: o.colorError,
        colorBgTextHover: o.colorFillSecondary,
        colorBgTextActive: o.colorFill,
        colorIcon: o.colorTextTertiary,
        colorIconHover: o.colorText,
        colorErrorOutline: Dc(o.colorErrorBg, o.colorBgContainer),
        colorWarningOutline: Dc(o.colorWarningBg, o.colorBgContainer),
        colorErrorAffix: o.colorError,
        colorWarningAffix: o.colorWarning,
        fontSizeIcon: o.fontSizeSM,
        lineWidthFocus: o.lineWidth * 3,
        lineWidth: o.lineWidth,
        controlOutlineWidth: o.lineWidth * 2,
        controlInteractiveSize: o.controlHeight / 2,
        controlItemBgHover: o.colorFillTertiary,
        controlItemBgActive: o.colorPrimaryBg,
        controlItemBgActiveHover: o.colorPrimaryBgHover,
        controlItemBgActiveDisabled: o.colorFill,
        controlTmpOutline: o.colorFillQuaternary,
        controlOutline: Dc(o.colorPrimaryBg, o.colorBgContainer),
        lineType: o.lineType,
        borderRadius: o.borderRadius,
        borderRadiusXS: o.borderRadiusXS,
        borderRadiusSM: o.borderRadiusSM,
        borderRadiusLG: o.borderRadiusLG,
        fontWeightStrong: 600,
        opacityLoading: 0.65,
        linkDecoration: 'none',
        linkHoverDecoration: 'none',
        linkFocusDecoration: 'none',
        controlPaddingHorizontal: 12,
        controlPaddingHorizontalSM: 8,
        paddingXXS: o.sizeXXS,
        paddingXS: o.sizeXS,
        paddingSM: o.sizeSM,
        padding: o.size,
        paddingMD: o.sizeMD,
        paddingLG: o.sizeLG,
        paddingXL: o.sizeXL,
        paddingContentHorizontalLG: o.sizeLG,
        paddingContentVerticalLG: o.sizeMS,
        paddingContentHorizontal: o.sizeMS,
        paddingContentVertical: o.sizeSM,
        paddingContentHorizontalSM: o.size,
        paddingContentVerticalSM: o.sizeXS,
        marginXXS: o.sizeXXS,
        marginXS: o.sizeXS,
        marginSM: o.sizeSM,
        margin: o.size,
        marginMD: o.sizeMD,
        marginLG: o.sizeLG,
        marginXL: o.sizeXL,
        marginXXL: o.sizeXXL,
        boxShadow: `
      0 6px 16px 0 ${l(0.08)},
      0 3px 6px -4px ${l(0.12)},
      0 9px 28px 8px ${l(0.05)}
    `,
        boxShadowSecondary: `
      0 6px 16px 0 ${l(0.08)},
      0 3px 6px -4px ${l(0.12)},
      0 9px 28px 8px ${l(0.05)}
    `,
        boxShadowTertiary: `
      0 1px 2px 0 ${l(0.05)},
      0 1px 6px -1px ${l(0.03)},
      0 2px 4px 0 ${l(0.03)}
    `,
        screenXS: s,
        screenXSMin: s,
        screenXSMax: c - 1,
        screenSM: c,
        screenSMMin: c,
        screenSMMax: u - 1,
        screenMD: u,
        screenMDMin: u,
        screenMDMax: m - 1,
        screenLG: m,
        screenLGMin: m,
        screenLGMax: f - 1,
        screenXL: f,
        screenXLMin: f,
        screenXLMax: d - 1,
        screenXXL: d,
        screenXXLMin: d,
        screenXXLMax: b - 1,
        screenXXXL: b,
        screenXXXLMin: b,
        boxShadowPopoverArrow: `2px 2px 5px ${l(0.05)}`,
        dropShadowPopover: `drop-shadow(0 6px 16px ${l(0.08)}) drop-shadow(0 3px 6px ${l(0.12)}) drop-shadow(0 9px 28px ${l(0.05)})`,
        boxShadowCard: `
      0 1px 2px -2px ${l(0.16)},
      0 3px 6px 0 ${l(0.12)},
      0 5px 12px 4px ${l(0.09)}
    `,
        boxShadowDrawerRight: `
      -6px 0 16px 0 ${l(0.08)},
      -3px 0 6px -4px ${l(0.12)},
      -9px 0 28px 8px ${l(0.05)}
    `,
        boxShadowDrawerLeft: `
      6px 0 16px 0 ${l(0.08)},
      3px 0 6px -4px ${l(0.12)},
      9px 0 28px 8px ${l(0.05)}
    `,
        boxShadowDrawerUp: `
      0 6px 16px 0 ${l(0.08)},
      0 3px 6px -4px ${l(0.12)},
      0 9px 28px 8px ${l(0.05)}
    `,
        boxShadowDrawerDown: `
      0 -6px 16px 0 ${l(0.08)},
      0 -3px 6px -4px ${l(0.12)},
      0 -9px 28px 8px ${l(0.05)}
    `,
        boxShadowTabsOverflowLeft: `inset 10px 0 8px -8px ${l(0.08)}`,
        boxShadowTabsOverflowRight: `inset -10px 0 8px -8px ${l(0.08)}`,
        boxShadowTabsOverflowTop: `inset 0 10px 8px -8px ${l(0.08)}`,
        boxShadowTabsOverflowBottom: `inset 0 -10px 8px -8px ${l(0.08)}`,
        ...r
      }
    )
  }
  var p0 = {
      lineHeight: !0,
      lineHeightSM: !0,
      lineHeightLG: !0,
      lineHeightHeading1: !0,
      lineHeightHeading2: !0,
      lineHeightHeading3: !0,
      lineHeightHeading4: !0,
      lineHeightHeading5: !0,
      opacityLoading: !0,
      fontWeightStrong: !0,
      zIndexPopupBase: !0,
      zIndexBase: !0,
      opacityImage: !0
    },
    IN = { motionBase: !0, motionUnit: !0 },
    JN = {
      screenXS: !0,
      screenXSMin: !0,
      screenXSMax: !0,
      screenSM: !0,
      screenSMMin: !0,
      screenSMMax: !0,
      screenMD: !0,
      screenMDMin: !0,
      screenMDMax: !0,
      screenLG: !0,
      screenLGMin: !0,
      screenLGMax: !0,
      screenXL: !0,
      screenXLMin: !0,
      screenXLMax: !0,
      screenXXL: !0,
      screenXXLMin: !0,
      screenXXLMax: !0,
      screenXXXL: !0,
      screenXXXLMin: !0
    },
    HT = (e, t, n) => {
      let r = n.getDerivativeToken(e),
        { override: o, ...a } = t,
        i = { ...r, override: o }
      return (
        (i = m0(i)),
        a &&
          Object.entries(a).forEach(([l, s]) => {
            let { theme: c, ...u } = s,
              m = u
            ;(c && (m = HT({ ...i, ...u }, { override: u }, c)), (i[l] = m))
          }),
        i
      )
    }
  function Qn() {
    let {
        token: e,
        hashed: t,
        theme: n,
        override: r,
        cssVar: o,
        zeroRuntime: a
      } = d0.default.useContext(zc),
      { csp: i, getPrefixCls: l } = d0.default.useContext(Ft),
      s = { prefix: o?.prefix ?? l(), key: o?.key ?? 'css-var-root' },
      c = `${MT}-${t || ''}`,
      u = n || wc,
      [m, f, d] = Vm(u, [po, e], {
        salt: c,
        override: r,
        getComputedToken: HT,
        cssVar: { ...s, unitless: p0, ignore: IN, preserve: JN },
        nonce: i?.nonce
      })
    return [u, d, t ? f : '', m, s, !!a]
  }
  var VT = T(O()),
    e3 = VT.default.createContext(void 0),
    Km = e3
  var go = 100,
    t3 = 10,
    n3 = go * t3,
    Rj = n3 + go,
    BT = {
      Modal: go,
      Drawer: go,
      Popover: go,
      Popconfirm: go,
      Tooltip: go,
      Tour: go,
      FloatButton: go
    },
    r3 = {
      SelectLike: 50,
      Dropdown: 50,
      DatePicker: 50,
      Menu: 50,
      ImagePreview: 1
    },
    o3 = (e) => e in BT,
    jT = (e, t) => {
      let [, n] = Qn(),
        r = UT.default.useContext(Km),
        o = o3(e),
        a
      if (t !== void 0) a = [t, t]
      else {
        let i = r ?? 0
        ;(o ? (i += (r ? 0 : n.zIndexPopupBase) + BT[e]) : (i += r3[e]),
          (a = [r === void 0 ? t : i, i]))
      }
      return a
    }
  var de = T(O())
  var $T = T(O()),
    PT = (0, $T.createContext)(void 0)
  var h0 = T(O())
  var Zm = T(O())
  var Lc = T(O())
  function qT(e) {
    return e && Lc.default.isValidElement(e) && e.type === Lc.default.Fragment
  }
  var a3 = (e, t, n) =>
    Lc.default.isValidElement(e)
      ? Lc.default.cloneElement(e, Mr(n) ? n(e.props || {}) : n)
      : t
  function Qm(e, t) {
    return a3(e, e, t)
  }
  var i3 = ({ children: e }) => {
      let { getPrefixCls: t } = Zm.default.useContext(Ft),
        n = t()
      return Zm.default.isValidElement(e)
        ? Zm.default.createElement(
            na,
            {
              visible: !0,
              motionName: `${n}-fade`,
              motionAppear: !0,
              motionEnter: !0,
              motionLeave: !1,
              removeOnLeave: !1
            },
            ({ style: r, className: o }) =>
              Qm(e, (a) => ({
                className: P(a.className, o),
                style: { ...a.style, ...r }
              }))
          )
        : e
    },
    kT = i3
  var Wm = [null, null]
  function l3(e) {
    if (Wm[0] !== e) {
      let t = {}
      ;(Object.keys(e).forEach((n) => {
        t[n] = { ...e[n], dynamicInset: !1 }
      }),
        (Wm[0] = e),
        (Wm[1] = t))
    }
    return Wm[1]
  }
  var s3 = ({ children: e }) => {
      let t = (n) => {
        let { id: r, builtinPlacements: o, popup: a } = n,
          i = Mr(a) ? a() : a,
          l = l3(o)
        return {
          ...n,
          getPopupContainer: null,
          arrow: !1,
          popup: h0.default.createElement(kT, { key: r }, i),
          builtinPlacements: l
        }
      }
      return h0.default.createElement(Jg, { postTriggerProps: t }, e)
    },
    Im = s3
  var jl = T(O()),
    g0 = jl.createContext(!1),
    FT = ({ children: e, disabled: t }) => {
      let n = jl.useContext(g0)
      return jl.createElement(g0.Provider, { value: t ?? n }, e)
    },
    XT = g0
  var v0 = T(O())
  var $l = T(O()),
    y0 = $l.createContext(void 0),
    YT = ({ children: e, size: t }) => {
      let n = $l.useContext(y0)
      return $l.createElement(y0.Provider, { value: t || n }, e)
    },
    Hc = y0
  function c3() {
    let e = (0, v0.useContext)(XT),
      t = (0, v0.useContext)(Hc)
    return { componentDisabled: e, componentSize: t }
  }
  var GT = c3
  var p2 = T(O())
  function St(e) {
    '@babel/helpers - typeof'
    return (
      (St =
        typeof Symbol == 'function' && typeof Symbol.iterator == 'symbol'
          ? function (t) {
              return typeof t
            }
          : function (t) {
              return t &&
                typeof Symbol == 'function' &&
                t.constructor === Symbol &&
                t !== Symbol.prototype
                ? 'symbol'
                : typeof t
            }),
      St(e)
    )
  }
  function KT(e) {
    if (Array.isArray(e)) return e
  }
  function QT(e, t) {
    var n =
      e == null
        ? null
        : (typeof Symbol < 'u' && e[Symbol.iterator]) || e['@@iterator']
    if (n != null) {
      var r,
        o,
        a,
        i,
        l = [],
        s = !0,
        c = !1
      try {
        if (((a = (n = n.call(e)).next), t === 0)) {
          if (Object(n) !== n) return
          s = !1
        } else
          for (
            ;
            !(s = (r = a.call(n)).done) && (l.push(r.value), l.length !== t);
            s = !0
          );
      } catch (u) {
        ;((c = !0), (o = u))
      } finally {
        try {
          if (!s && n.return != null && ((i = n.return()), Object(i) !== i))
            return
        } finally {
          if (c) throw o
        }
      }
      return l
    }
  }
  function ZT() {
    throw new TypeError(`Invalid attempt to destructure non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)
  }
  function Jm(e, t) {
    return KT(e) || QT(e, t) || _m(e, t) || ZT()
  }
  function WT(e, t) {
    if (St(e) != 'object' || !e) return e
    var n = e[Symbol.toPrimitive]
    if (n !== void 0) {
      var r = n.call(e, t || 'default')
      if (St(r) != 'object') return r
      throw new TypeError('@@toPrimitive must return a primitive value.')
    }
    return (t === 'string' ? String : Number)(e)
  }
  function ed(e) {
    var t = WT(e, 'string')
    return St(t) == 'symbol' ? t : t + ''
  }
  function Ut(e, t, n) {
    return (
      (t = ed(t)) in e
        ? Object.defineProperty(e, t, {
            value: n,
            enumerable: !0,
            configurable: !0,
            writable: !0
          })
        : (e[t] = n),
      e
    )
  }
  function IT(e, t) {
    var n = Object.keys(e)
    if (Object.getOwnPropertySymbols) {
      var r = Object.getOwnPropertySymbols(e)
      ;(t &&
        (r = r.filter(function (o) {
          return Object.getOwnPropertyDescriptor(e, o).enumerable
        })),
        n.push.apply(n, r))
    }
    return n
  }
  function Nt(e) {
    for (var t = 1; t < arguments.length; t++) {
      var n = arguments[t] != null ? arguments[t] : {}
      t % 2
        ? IT(Object(n), !0).forEach(function (r) {
            Ut(e, r, n[r])
          })
        : Object.getOwnPropertyDescriptors
          ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n))
          : IT(Object(n)).forEach(function (r) {
              Object.defineProperty(e, r, Object.getOwnPropertyDescriptor(n, r))
            })
    }
    return e
  }
  var u2 = T(O())
  function wr(e, t) {
    if (!(e instanceof t))
      throw new TypeError('Cannot call a class as a function')
  }
  function JT(e, t) {
    for (var n = 0; n < t.length; n++) {
      var r = t[n]
      ;((r.enumerable = r.enumerable || !1),
        (r.configurable = !0),
        'value' in r && (r.writable = !0),
        Object.defineProperty(e, ed(r.key), r))
    }
  }
  function Nr(e, t, n) {
    return (
      t && JT(e.prototype, t),
      n && JT(e, n),
      Object.defineProperty(e, 'prototype', { writable: !1 }),
      e
    )
  }
  function pa(e) {
    if (e === void 0)
      throw new ReferenceError(
        "this hasn't been initialised - super() hasn't been called"
      )
    return e
  }
  function td(e, t) {
    return (
      (td = Object.setPrototypeOf
        ? Object.setPrototypeOf.bind()
        : function (n, r) {
            return ((n.__proto__ = r), n)
          }),
      td(e, t)
    )
  }
  function nd(e, t) {
    if (typeof t != 'function' && t !== null)
      throw new TypeError('Super expression must either be null or a function')
    ;((e.prototype = Object.create(t && t.prototype, {
      constructor: { value: e, writable: !0, configurable: !0 }
    })),
      Object.defineProperty(e, 'prototype', { writable: !1 }),
      t && td(e, t))
  }
  function Vc(e) {
    return (
      (Vc = Object.setPrototypeOf
        ? Object.getPrototypeOf.bind()
        : function (t) {
            return t.__proto__ || Object.getPrototypeOf(t)
          }),
      Vc(e)
    )
  }
  function b0() {
    try {
      var e = !Boolean.prototype.valueOf.call(
        Reflect.construct(Boolean, [], function () {})
      )
    } catch {}
    return (b0 = function () {
      return !!e
    })()
  }
  function e2(e, t) {
    if (t && (St(t) == 'object' || typeof t == 'function')) return t
    if (t !== void 0)
      throw new TypeError(
        'Derived constructors may only return object or undefined'
      )
    return pa(e)
  }
  function rd(e) {
    var t = b0()
    return function () {
      var n,
        r = Vc(e)
      if (t) {
        var o = Vc(this).constructor
        n = Reflect.construct(r, arguments, o)
      } else n = r.apply(this, arguments)
      return e2(this, n)
    }
  }
  var u3 = Nr(function e() {
      wr(this, e)
    }),
    od = u3
  var t2 = 'CALC_UNIT',
    f3 = new RegExp(t2, 'g')
  function S0(e) {
    return typeof e == 'number' ? ''.concat(e).concat(t2) : e
  }
  var n2 = (function (e) {
    nd(n, e)
    var t = rd(n)
    function n(r, o) {
      var a
      ;(wr(this, n),
        (a = t.call(this)),
        Ut(pa(a), 'result', ''),
        Ut(pa(a), 'unitlessCssVar', void 0),
        Ut(pa(a), 'lowPriority', void 0))
      var i = St(r)
      return (
        (a.unitlessCssVar = o),
        r instanceof n
          ? (a.result = '('.concat(r.result, ')'))
          : i === 'number'
            ? (a.result = S0(r))
            : i === 'string' && (a.result = r),
        a
      )
    }
    return (
      Nr(n, [
        {
          key: 'add',
          value: function (o) {
            return (
              o instanceof n
                ? (this.result = ''
                    .concat(this.result, ' + ')
                    .concat(o.getResult()))
                : (typeof o == 'number' || typeof o == 'string') &&
                  (this.result = ''.concat(this.result, ' + ').concat(S0(o))),
              (this.lowPriority = !0),
              this
            )
          }
        },
        {
          key: 'sub',
          value: function (o) {
            return (
              o instanceof n
                ? (this.result = ''
                    .concat(this.result, ' - ')
                    .concat(o.getResult()))
                : (typeof o == 'number' || typeof o == 'string') &&
                  (this.result = ''.concat(this.result, ' - ').concat(S0(o))),
              (this.lowPriority = !0),
              this
            )
          }
        },
        {
          key: 'mul',
          value: function (o) {
            return (
              this.lowPriority && (this.result = '('.concat(this.result, ')')),
              o instanceof n
                ? (this.result = ''
                    .concat(this.result, ' * ')
                    .concat(o.getResult(!0)))
                : (typeof o == 'number' || typeof o == 'string') &&
                  (this.result = ''.concat(this.result, ' * ').concat(o)),
              (this.lowPriority = !1),
              this
            )
          }
        },
        {
          key: 'div',
          value: function (o) {
            return (
              this.lowPriority && (this.result = '('.concat(this.result, ')')),
              o instanceof n
                ? (this.result = ''
                    .concat(this.result, ' / ')
                    .concat(o.getResult(!0)))
                : (typeof o == 'number' || typeof o == 'string') &&
                  (this.result = ''.concat(this.result, ' / ').concat(o)),
              (this.lowPriority = !1),
              this
            )
          }
        },
        {
          key: 'getResult',
          value: function (o) {
            return this.lowPriority || o
              ? '('.concat(this.result, ')')
              : this.result
          }
        },
        {
          key: 'equal',
          value: function (o) {
            var a = this,
              i = o || {},
              l = i.unit,
              s = !0
            return (
              typeof l == 'boolean'
                ? (s = l)
                : Array.from(this.unitlessCssVar).some(function (c) {
                    return a.result.includes(c)
                  }) && (s = !1),
              (this.result = this.result.replace(f3, s ? 'px' : '')),
              typeof this.lowPriority < 'u'
                ? 'calc('.concat(this.result, ')')
                : this.result
            )
          }
        }
      ]),
      n
    )
  })(od)
  var m3 = (function (e) {
      nd(n, e)
      var t = rd(n)
      function n(r) {
        var o
        return (
          wr(this, n),
          (o = t.call(this)),
          Ut(pa(o), 'result', 0),
          r instanceof n
            ? (o.result = r.result)
            : typeof r == 'number' && (o.result = r),
          o
        )
      }
      return (
        Nr(n, [
          {
            key: 'add',
            value: function (o) {
              return (
                o instanceof n
                  ? (this.result += o.result)
                  : typeof o == 'number' && (this.result += o),
                this
              )
            }
          },
          {
            key: 'sub',
            value: function (o) {
              return (
                o instanceof n
                  ? (this.result -= o.result)
                  : typeof o == 'number' && (this.result -= o),
                this
              )
            }
          },
          {
            key: 'mul',
            value: function (o) {
              return (
                o instanceof n
                  ? (this.result *= o.result)
                  : typeof o == 'number' && (this.result *= o),
                this
              )
            }
          },
          {
            key: 'div',
            value: function (o) {
              return (
                o instanceof n
                  ? (this.result /= o.result)
                  : typeof o == 'number' && (this.result /= o),
                this
              )
            }
          },
          {
            key: 'equal',
            value: function () {
              return this.result
            }
          }
        ]),
        n
      )
    })(od),
    r2 = m3
  var d3 = function (t, n) {
      var r = t === 'css' ? n2 : r2
      return function (o) {
        return new r(o, n)
      }
    },
    ad = d3
  var p3 = function (t, n) {
      return ''.concat(
        [
          n,
          t
            .replace(/([A-Z]+)([A-Z][a-z]+)/g, '$1-$2')
            .replace(/([a-z])([A-Z])/g, '$1-$2')
        ]
          .filter(Boolean)
          .join('-')
      )
    },
    x0 = p3
  function h3(e, t, n, r) {
    var o = Nt({}, t[e])
    if (r != null && r.deprecatedTokens) {
      var a = r.deprecatedTokens
      a.forEach(function (l) {
        var s = Jm(l, 2),
          c = s[0],
          u = s[1]
        if ((o != null && o[c]) || (o != null && o[u])) {
          var m
          ;((m = o[u]) !== null && m !== void 0) || (o[u] = o?.[c])
        }
      })
    }
    var i = Nt(Nt({}, n), o)
    return (
      Object.keys(i).forEach(function (l) {
        i[l] === t[l] && delete i[l]
      }),
      i
    )
  }
  var E0 = h3
  var o2 = typeof CSSINJS_STATISTIC < 'u',
    C0 = !0
  function yo() {
    for (var e = arguments.length, t = new Array(e), n = 0; n < e; n++)
      t[n] = arguments[n]
    if (!o2) return Object.assign.apply(Object, [{}].concat(t))
    C0 = !1
    var r = {}
    return (
      t.forEach(function (o) {
        if (St(o) === 'object') {
          var a = Object.keys(o)
          a.forEach(function (i) {
            Object.defineProperty(r, i, {
              configurable: !0,
              enumerable: !0,
              get: function () {
                return o[i]
              }
            })
          })
        }
      }),
      (C0 = !0),
      r
    )
  }
  var id = {}
  function g3() {}
  var y3 = function (t) {
      var n,
        r = t,
        o = g3
      return (
        o2 &&
          typeof Proxy < 'u' &&
          ((n = new Set()),
          (r = new Proxy(t, {
            get: function (i, l) {
              if (C0) {
                var s
                ;(s = n) === null || s === void 0 || s.add(l)
              }
              return i[l]
            }
          })),
          (o = function (i, l) {
            var s
            id[i] = {
              global: Array.from(n),
              component: Nt(
                Nt(
                  {},
                  (s = id[i]) === null || s === void 0 ? void 0 : s.component
                ),
                l
              )
            }
          })),
        { token: r, keys: n, flush: o }
      )
    },
    ld = y3
  function v3(e, t, n) {
    if (typeof n == 'function') {
      var r
      return n(yo(t, (r = t[e]) !== null && r !== void 0 ? r : {}))
    }
    return n ?? {}
  }
  var R0 = v3
  function b3(e) {
    return e === 'js'
      ? { max: Math.max, min: Math.min }
      : {
          max: function () {
            for (var n = arguments.length, r = new Array(n), o = 0; o < n; o++)
              r[o] = arguments[o]
            return 'max('.concat(
              r
                .map(function (a) {
                  return an(a)
                })
                .join(','),
              ')'
            )
          },
          min: function () {
            for (var n = arguments.length, r = new Array(n), o = 0; o < n; o++)
              r[o] = arguments[o]
            return 'min('.concat(
              r
                .map(function (a) {
                  return an(a)
                })
                .join(','),
              ')'
            )
          }
        }
  }
  var a2 = b3
  var l2 = T(O()),
    S3 = 1e3 * 60 * 10,
    x3 = (function () {
      function e() {
        ;(wr(this, e),
          Ut(this, 'map', new Map()),
          Ut(this, 'objectIDMap', new WeakMap()),
          Ut(this, 'nextID', 0),
          Ut(this, 'lastAccessBeat', new Map()),
          Ut(this, 'accessBeat', 0))
      }
      return (
        Nr(e, [
          {
            key: 'set',
            value: function (n, r) {
              this.clear()
              var o = this.getCompositeKey(n)
              ;(this.map.set(o, r), this.lastAccessBeat.set(o, Date.now()))
            }
          },
          {
            key: 'get',
            value: function (n) {
              var r = this.getCompositeKey(n),
                o = this.map.get(r)
              return (
                this.lastAccessBeat.set(r, Date.now()),
                (this.accessBeat += 1),
                o
              )
            }
          },
          {
            key: 'getCompositeKey',
            value: function (n) {
              var r = this,
                o = n.map(function (a) {
                  return a && St(a) === 'object'
                    ? 'obj_'.concat(r.getObjectID(a))
                    : ''.concat(St(a), '_').concat(a)
                })
              return o.join('|')
            }
          },
          {
            key: 'getObjectID',
            value: function (n) {
              if (this.objectIDMap.has(n)) return this.objectIDMap.get(n)
              var r = this.nextID
              return (this.objectIDMap.set(n, r), (this.nextID += 1), r)
            }
          },
          {
            key: 'clear',
            value: function () {
              var n = this
              if (this.accessBeat > 1e4) {
                var r = Date.now()
                ;(this.lastAccessBeat.forEach(function (o, a) {
                  r - o > S3 && (n.map.delete(a), n.lastAccessBeat.delete(a))
                }),
                  (this.accessBeat = 0))
              }
            }
          }
        ]),
        e
      )
    })(),
    i2 = new x3()
  function E3(e, t) {
    return l2.default.useMemo(function () {
      var n = i2.get(t)
      if (n) return n
      var r = e()
      return (i2.set(t, r), r)
    }, t)
  }
  var s2 = E3
  var C3 = function () {
      return {}
    },
    c2 = C3
  function R3(e) {
    var t = e.useCSP,
      n = t === void 0 ? c2 : t,
      r = e.useToken,
      o = e.usePrefix,
      a = e.getResetStyles,
      i = e.getCommonStyle,
      l = e.getCompUnitless
    function s(f, d, b, v) {
      var x = Array.isArray(f) ? f[0] : f
      function p(C) {
        return ''
          .concat(String(x))
          .concat(C.slice(0, 1).toUpperCase())
          .concat(C.slice(1))
      }
      var h = v?.unitless || {},
        g = typeof l == 'function' ? l(f) : {},
        y = Nt(Nt({}, g), {}, Ut({}, p('zIndexPopup'), !0))
      Object.keys(h).forEach(function (C) {
        y[p(C)] = h[C]
      })
      var S = Nt(Nt({}, v), {}, { unitless: y, prefixToken: p }),
        R = u(f, d, b, S),
        E = c(x, b, S)
      return function (C) {
        var M =
            arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : C,
          w = R(C, M),
          _ = v?.extraCssVarPrefixCls,
          z = typeof _ == 'function' ? _({ prefixCls: C, rootCls: M }) : _,
          U = E(z != null && z.length ? [M].concat(co(z)) : M)
        return [w, U]
      }
    }
    function c(f, d, b) {
      var v = b.unitless,
        x = b.prefixToken,
        p = b.ignore
      return function (h) {
        var g = r(),
          y = g.cssVar,
          S = g.realToken,
          R = n()
        return (
          n0(
            {
              path: [f],
              prefix: y.prefix,
              key: y.key,
              unitless: v,
              ignore: p,
              token: S,
              scope: h,
              nonce: function () {
                return R.nonce
              }
            },
            function () {
              var E = R0(f, S, d),
                C = E0(f, S, E, { deprecatedTokens: b?.deprecatedTokens })
              return (
                E &&
                  Object.keys(E).forEach(function (M) {
                    ;((C[x(M)] = C[M]), delete C[M])
                  }),
                C
              )
            }
          ),
          y?.key
        )
      }
    }
    function u(f, d, b) {
      var v =
          arguments.length > 3 && arguments[3] !== void 0 ? arguments[3] : {},
        x = Array.isArray(f) ? f : [f, f],
        p = Jm(x, 1),
        h = p[0],
        g = x.join('-'),
        y = e.layer || { name: 'antd' }
      return function (S) {
        var R =
            arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : S,
          E = r(),
          C = E.theme,
          M = E.realToken,
          w = E.hashId,
          _ = E.token,
          z = E.cssVar,
          U = E.zeroRuntime,
          L = (0, u2.useMemo)(function () {
            return U
          }, [])
        if (L) return w
        var V = o(),
          F = V.rootPrefixCls,
          pe = V.iconPrefixCls,
          K = n(),
          $e = 'css',
          ot = s2(
            function () {
              var ie = new Set()
              return (
                Object.keys(v.unitless || {}).forEach(function (Ee) {
                  ;(ie.add(zl(Ee, z.prefix)), ie.add(zl(Ee, x0(h, z.prefix))))
                }),
                ad($e, ie)
              )
            },
            [$e, h, z?.prefix]
          ),
          ft = a2($e),
          ze = ft.max,
          xt = ft.min,
          xe = {
            theme: C,
            token: _,
            hashId: w,
            nonce: function () {
              return K.nonce
            },
            clientOnly: v.clientOnly,
            layer: y,
            order: v.order || -999
          }
        return (
          typeof a == 'function' &&
            da(
              Nt(Nt({}, xe), {}, { clientOnly: !1, path: ['Shared', F] }),
              function () {
                return a(_, {
                  prefix: { rootPrefixCls: F, iconPrefixCls: pe },
                  csp: K
                })
              }
            ),
          da(Nt(Nt({}, xe), {}, { path: [g, S, pe] }), function () {
            if (v.injectStyle === !1) return []
            var ie = ld(_),
              Ee = ie.token,
              Pe = ie.flush,
              k = R0(h, M, b),
              he = '.'.concat(S),
              De = E0(h, M, k, { deprecatedTokens: v.deprecatedTokens })
            k &&
              St(k) === 'object' &&
              Object.keys(k).forEach(function (Tn) {
                k[Tn] = 'var('.concat(zl(Tn, x0(h, z.prefix)), ')')
              })
            var Ze = yo(
                Ee,
                {
                  componentCls: he,
                  prefixCls: S,
                  iconCls: '.'.concat(pe),
                  antCls: '.'.concat(F),
                  calc: ot,
                  max: ze,
                  min: xt
                },
                k
              ),
              Le = d(Ze, {
                hashId: w,
                prefixCls: S,
                rootPrefixCls: F,
                iconPrefixCls: pe
              })
            Pe(h, De)
            var at = typeof i == 'function' ? i(Ze, S, R, v.resetFont) : null
            return [v.resetStyle === !1 ? null : at, Le]
          }),
          w
        )
      }
    }
    function m(f, d, b) {
      var v =
          arguments.length > 3 && arguments[3] !== void 0 ? arguments[3] : {},
        x = u(f, d, b, Nt({ resetStyle: !1, order: -998 }, v)),
        p = function (g) {
          var y = g.prefixCls,
            S = g.rootCls,
            R = S === void 0 ? y : S
          return (x(y, R), null)
        }
      return p
    }
    return {
      genStyleHooks: s,
      genSubStyleComponent: m,
      genComponentStyleHook: u
    }
  }
  var T0 = R3
  var A0 = T(O())
  var f2 = (e, t = !1) => ({
      boxSizing: 'border-box',
      margin: 0,
      padding: 0,
      color: e.colorText,
      fontSize: e.fontSize,
      lineHeight: e.lineHeight,
      listStyle: 'none',
      fontFamily: t ? 'inherit' : e.fontFamily
    }),
    T3 = () => ({
      display: 'inline-flex',
      alignItems: 'center',
      color: 'inherit',
      fontStyle: 'normal',
      lineHeight: 0,
      textAlign: 'center',
      textTransform: 'none',
      verticalAlign: '-0.125em',
      textRendering: 'optimizeLegibility',
      '-webkit-font-smoothing': 'antialiased',
      '-moz-osx-font-smoothing': 'grayscale',
      '> *': { lineHeight: 1 },
      svg: { display: 'inline-block' }
    }),
    A3 = new ct('loadingCircle', { '100%': { transform: 'rotate(360deg)' } })
  var O3 = (e, t) => ({
      outline: `${an(e.lineWidthFocus)} solid ${e.colorPrimaryBorder}`,
      outlineOffset: t ?? 1,
      transition: ['outline-offset', 'outline'].map((n) => `${n} 0s`).join(', ')
    }),
    M3 = (e, t) => ({ '&:focus-visible': O3(e, t) }),
    m2 = (e) => ({
      a: {
        color: e.colorLink,
        textDecoration: e.linkDecoration,
        backgroundColor: 'transparent',
        outline: 'none',
        cursor: 'pointer',
        transition: `color ${e.motionDurationSlow}`,
        '-webkit-text-decoration-skip': 'objects',
        '&:hover': { color: e.colorLinkHover },
        '&:active': { color: e.colorLinkActive },
        '&:active, &:hover': {
          textDecoration: e.linkHoverDecoration,
          outline: 0
        },
        '&:focus': { textDecoration: e.linkFocusDecoration, outline: 0 },
        ...M3(e),
        '&[disabled]': { color: e.colorTextDisabled, cursor: 'not-allowed' }
      }
    }),
    d2 = (e, t, n, r) => {
      let o = `[class^="${t}"], [class*=" ${t}"]`,
        a = n ? `.${n}` : o,
        i = {
          boxSizing: 'border-box',
          '&::before, &::after': { boxSizing: 'border-box' }
        },
        l = {}
      return (
        r !== !1 && (l = { fontFamily: e.fontFamily, fontSize: e.fontSize }),
        { [a]: { ...l, ...i, [o]: i } }
      )
    },
    sd = (e) => ({
      [`.${e}`]: { ...T3(), [`.${e} .${e}-icon`]: { display: 'block' } },
      [`.${e}-spin`]: {
        animationName: A3,
        animationDuration: '1s',
        animationIterationCount: 'infinite',
        animationTimingFunction: 'linear'
      }
    })
  var {
      genStyleHooks: O0,
      genComponentStyleHook: _3,
      genSubStyleComponent: w3
    } = T0({
      usePrefix: () => {
        let { getPrefixCls: e, iconPrefixCls: t } = (0, A0.useContext)(Ft)
        return { rootPrefixCls: e(), iconPrefixCls: t }
      },
      useToken: () => {
        let [e, t, n, r, o, a] = Qn()
        return {
          theme: e,
          realToken: t,
          hashId: n,
          token: r,
          cssVar: o,
          zeroRuntime: a
        }
      },
      useCSP: () => {
        let { csp: e } = (0, A0.useContext)(Ft)
        return e ?? {}
      },
      getResetStyles: (e, t) => {
        let n = m2(e)
        return [n, { '&': n }, sd(t?.prefix.iconPrefixCls ?? _c)]
      },
      getCommonStyle: d2,
      getCompUnitless: () => p0
    }),
    Pl = (e, t) => {
      let n = `--${e.replace(/\./g, '')}-${t}-`
      return [
        (a) => `${n}${a}`,
        (a, i) => (i ? `var(${n}${a}, ${i})` : `var(${n}${a})`)
      ]
    }
  function cd(e, t) {
    return ho.reduce((n, r) => {
      let o = e[`${r}1`],
        a = e[`${r}3`],
        i = e[`${r}6`],
        l = e[`${r}7`]
      return {
        ...n,
        ...t(r, {
          lightColor: o,
          lightBorderColor: a,
          darkColor: i,
          textColor: l
        })
      }
    }, {})
  }
  var N3 = (e, t) => {
      let [n, r] = Qn()
      return da(
        {
          theme: n,
          token: r,
          hashId: '',
          path: ['ant-design-icons', e],
          nonce: () => t?.nonce,
          layer: { name: 'antd' }
        },
        () => sd(e)
      )
    },
    ud = N3
  function M0(e, t, n) {
    let r = Rm('ConfigProvider'),
      o = e || {},
      a =
        o.inherit === !1 || !t
          ? { ...Nc, hashed: t?.hashed ?? Nc.hashed, cssVar: t?.cssVar }
          : t,
      i = (0, p2.useId)()
    return oo(
      () => {
        if (!e) return t
        let l = { ...a.components }
        Object.keys(e.components || {}).forEach((u) => {
          l[u] = { ...l[u], ...e.components[u] }
        })
        let s = `css-var-${i.replace(/:/g, '')}`,
          c = {
            prefix: n?.prefixCls,
            ...a.cssVar,
            ...o.cssVar,
            key: o.cssVar?.key || s
          }
        return {
          ...a,
          ...o,
          token: { ...a.token, ...o.token },
          components: l,
          cssVar: c
        }
      },
      [o, a],
      (l, s) =>
        l.some((c, u) => {
          let m = s[u]
          return !Xa(c, m, !0)
        })
    )
  }
  var vo = T(O())
  var h2 = vo.createContext(!0)
  function _0(e) {
    let t = vo.useContext(h2),
      { children: n } = e,
      [, r] = Qn(),
      { motion: o } = r,
      a = vo.useRef(!1)
    return (
      a.current || (a.current = t !== o),
      a.current
        ? vo.createElement(
            h2.Provider,
            { value: o },
            vo.createElement(Ng, { motion: o }, n)
          )
        : n
    )
  }
  var z3 = T(O())
  var g2 = () => null
  var D3 = ({ iconPrefixCls: e, csp: t }) => (ud(e, t), null)
  var L3 = [
      'getTargetContainer',
      'getPopupContainer',
      'renderEmpty',
      'input',
      'pagination',
      'form',
      'select',
      'button'
    ],
    H3,
    V3,
    U3,
    B3
  var j3 = (e) => {
    let { prefixCls: t, iconPrefixCls: n, theme: r, holderRender: o } = e
    ;(t !== void 0 && (H3 = t),
      n !== void 0 && (V3 = n),
      'holderRender' in e && (B3 = o),
      r && (U3 = r))
  }
  var $3 = (e) => {
      let {
          children: t,
          csp: n,
          autoInsertSpaceInButton: r,
          alert: o,
          affix: a,
          anchor: i,
          app: l,
          form: s,
          locale: c,
          componentSize: u,
          direction: m,
          space: f,
          splitter: d,
          virtual: b,
          dropdownMatchSelectWidth: v,
          popupMatchSelectWidth: x,
          popupOverflow: p,
          legacyLocale: h,
          parentContext: g,
          iconPrefixCls: y,
          theme: S,
          componentDisabled: R,
          segmented: E,
          statistic: C,
          spin: M,
          calendar: w,
          carousel: _,
          cascader: z,
          collapse: U,
          typography: L,
          checkbox: V,
          descriptions: F,
          divider: pe,
          drawer: K,
          skeleton: $e,
          steps: ot,
          image: ft,
          layout: ze,
          list: xt,
          mentions: xe,
          modal: ie,
          progress: Ee,
          result: Pe,
          slider: k,
          breadcrumb: he,
          masonry: De,
          menu: Ze,
          pagination: Le,
          input: at,
          inputPassword: Tn,
          inputSearch: X,
          textArea: mt,
          otp: qe,
          empty: zt,
          badge: Et,
          borderBeam: Xt,
          radio: We,
          rate: mr,
          ribbon: dt,
          switch: ke,
          transfer: ln,
          avatar: zr,
          message: dr,
          tag: pr,
          table: hr,
          card: ne,
          cardMeta: gr,
          tabs: sn,
          timeline: An,
          timePicker: Fe,
          upload: J,
          notification: ge,
          tree: Ct,
          colorPicker: Ce,
          datePicker: On,
          rangePicker: Zn,
          flex: Wn,
          wave: Dr,
          dropdown: ga,
          warning: ya,
          tour: kl,
          tooltip: So,
          popover: fi,
          popconfirm: mi,
          qrcode: di,
          floatButton: Lr,
          floatButtonGroup: xo,
          variant: Hr,
          inputNumber: Eo,
          treeSelect: pi,
          watermark: hi
        } = e,
        In = de.useMemo(
          () =>
            Al(c) &&
            Object.prototype.hasOwnProperty.call(c, 'default') &&
            c.default?.locale
              ? c.default
              : c,
          [c]
        ),
        Vr = de.useCallback(
          (Ve, Gt) => {
            let { prefixCls: Ur } = e
            if (Gt) return Gt
            let yr = Ur || g.getPrefixCls('')
            return Ve ? `${yr}-${Ve}` : yr
          },
          [g.getPrefixCls, e.prefixCls]
        ),
        Yt = y || g.iconPrefixCls || _c,
        pt = n || g.csp,
        Mn = M0(S, g.theme, { prefixCls: Vr('') }),
        _n = {
          csp: pt,
          autoInsertSpaceInButton: r,
          alert: o,
          affix: a,
          anchor: i,
          app: l,
          locale: In || h,
          direction: m,
          space: f,
          splitter: d,
          virtual: b,
          popupMatchSelectWidth: x ?? v,
          popupOverflow: p,
          getPrefixCls: Vr,
          iconPrefixCls: Yt,
          theme: Mn,
          segmented: E,
          statistic: C,
          spin: M,
          calendar: w,
          carousel: _,
          cascader: z,
          collapse: U,
          typography: L,
          checkbox: V,
          descriptions: F,
          divider: pe,
          drawer: K,
          skeleton: $e,
          steps: ot,
          image: ft,
          input: at,
          inputPassword: Tn,
          inputSearch: X,
          textArea: mt,
          otp: qe,
          layout: ze,
          list: xt,
          mentions: xe,
          modal: ie,
          progress: Ee,
          result: Pe,
          slider: k,
          breadcrumb: he,
          masonry: De,
          menu: Ze,
          pagination: Le,
          empty: zt,
          badge: Et,
          borderBeam: Xt,
          radio: We,
          rate: mr,
          ribbon: dt,
          switch: ke,
          transfer: ln,
          avatar: zr,
          message: dr,
          tag: pr,
          table: hr,
          card: ne,
          cardMeta: gr,
          tabs: sn,
          timeline: An,
          timePicker: Fe,
          upload: J,
          notification: ge,
          tree: Ct,
          colorPicker: Ce,
          datePicker: On,
          rangePicker: Zn,
          flex: Wn,
          wave: Dr,
          dropdown: ga,
          warning: ya,
          tour: kl,
          tooltip: So,
          popover: fi,
          popconfirm: mi,
          qrcode: di,
          floatButton: Lr,
          floatButtonGroup: xo,
          variant: Hr,
          inputNumber: Eo,
          treeSelect: pi,
          watermark: hi
        },
        Bt = { ...g }
      ;(Object.keys(_n).forEach((Ve) => {
        _n[Ve] !== void 0 && (Bt[Ve] = _n[Ve])
      }),
        L3.forEach((Ve) => {
          let Gt = e[Ve]
          Gt && (Bt[Ve] = Gt)
        }),
        typeof r < 'u' && (Bt.button = { autoInsertSpace: r, ...Bt.button }))
      let Jn = oo(
          () => Bt,
          Bt,
          (Ve, Gt) => {
            let Ur = Object.keys(Ve),
              yr = Object.keys(Gt)
            return Ur.length !== yr.length || Ur.some((cn) => Ve[cn] !== Gt[cn])
          }
        ),
        { layer: gi } = de.useContext(cr),
        yi = de.useMemo(
          () => ({ prefixCls: Yt, csp: pt, layer: gi ? 'antd' : void 0 }),
          [Yt, pt, gi]
        ),
        He = de.createElement(
          de.Fragment,
          null,
          de.createElement(D3, { iconPrefixCls: Yt, csp: pt }),
          de.createElement(g2, { dropdownMatchSelectWidth: v }),
          t
        ),
        va = de.useMemo(
          () =>
            Ar(
              Ol.Form?.defaultValidateMessages || {},
              Jn.locale?.Form?.defaultValidateMessages || {},
              Jn.form?.validateMessages || {},
              s?.validateMessages || {}
            ),
          [Jn, s?.validateMessages]
        )
      ;(Object.keys(va).length > 0 &&
        (He = de.createElement(PT.Provider, { value: va }, He)),
        In && (He = de.createElement(LR, { locale: In, _ANT_MARK__: DR }, He)),
        (Yt || pt) && (He = de.createElement(Tl.Provider, { value: yi }, He)),
        u && (He = de.createElement(YT, { size: u }, He)),
        (He = de.createElement(_0, null, He)),
        So?.unique && (He = de.createElement(Im, null, He)))
      let Fl = de.useMemo(() => {
        let {
            algorithm: Ve,
            token: Gt,
            components: Ur,
            cssVar: yr,
            ...cn
          } = Mn || {},
          ba = Ve && (!Array.isArray(Ve) || Ve.length > 0) ? fa(Ve) : wc,
          Co = {}
        Object.entries(Ur || {}).forEach(([Sa, xa]) => {
          let un = { ...xa }
          ;('algorithm' in un &&
            (un.algorithm === !0
              ? (un.theme = ba)
              : (Array.isArray(un.algorithm) || Mr(un.algorithm)) &&
                (un.theme = fa(un.algorithm)),
            delete un.algorithm),
            (Co[Sa] = un))
        })
        let Ro = { ...po, ...Gt }
        return {
          ...cn,
          theme: ba,
          token: Ro,
          components: Co,
          override: { override: Ro, ...Co },
          cssVar: yr
        }
      }, [Mn])
      return (
        S && (He = de.createElement(zc.Provider, { value: Fl }, He)),
        Jn.warning &&
          (He = de.createElement(CR.Provider, { value: Jn.warning }, He)),
        R !== void 0 && (He = de.createElement(FT, { disabled: R }, He)),
        de.createElement(Ft.Provider, { value: Jn }, He)
      )
    },
    Uc = (e) => {
      let t = de.useContext(Ft),
        n = de.useContext(Mm)
      return de.createElement($3, { parentContext: t, legacyLocale: n, ...e })
    }
  Uc.ConfigContext = Ft
  Uc.SizeContext = Hc
  Uc.config = j3
  Uc.useConfig = GT
  Object.defineProperty(Uc, 'SizeContext', { get: () => Hc })
  var P3 = ql.createContext(null)
  var y2 = (e) => {
    let { children: t } = e
    return ql.createElement(P3.Provider, { value: null }, t)
  }
  var q3 = (e) => {
      let { space: t, form: n, children: r } = e
      if (!ER(r)) return null
      let o = r
      return (
        n &&
          (o = w0.default.createElement(GC, { override: !0, status: !0 }, o)),
        t && (o = w0.default.createElement(y2, null, o)),
        o
      )
    },
    v2 = q3
  var md = T(O())
  var fd = (e, t) => {
    let n = { ...e }
    return (
      Object.keys(t).forEach((r) => {
        t[r]._default ? n[r] || (n[r] = {}) : (n[r] = fd(n[r], t[r]))
      }),
      n
    )
  }
  var S2 = (e = {}, ...t) =>
      t
        .filter((n) => !!n)
        .reduce(
          (n, r) => (
            Object.keys(r).forEach((o) => {
              let a = e[o],
                i = r[o]
              if (a)
                if (Al(i)) n[o] = S2(a, n[o], i)
                else {
                  let { _default: l } = a
                  l && ((n[o] = n[o] || {}), (n[o][l] = P(n[o][l], i)))
                }
              else n[o] = P(n[o], i)
            }),
            n
          ),
          {}
        ),
    k3 = (e, ...t) =>
      md.useMemo(() => S2.apply(void 0, [e].concat(t)), [e].concat(t)),
    F3 = (...e) =>
      e
        .filter((t) => !!t)
        .reduce(
          (t, n = {}) => (
            Object.keys(n).forEach((r) => {
              t[r] = { ...t[r], ...n[r] }
            }),
            t
          ),
          {}
        ),
    X3 = (...e) => md.useMemo(() => F3.apply(void 0, e), [].concat(e)),
    b2 = (e, t) => (Mr(e) ? e(t) : e),
    dd = (e, t, n, r) => {
      let o = e.map((s) => (s ? b2(s, n) : void 0)),
        a = t.map((s) => (s ? b2(s, n) : void 0)),
        i = k3.apply(void 0, [r].concat(co(o))),
        l = X3.apply(void 0, co(a))
      return md.useMemo(() => (r ? [fd(i, r), fd(l, r)] : [i, l]), [i, l, r])
    }
  var x2 = (e, t, n) => (n !== void 0 ? n : `${e}-${t}`)
  function E2(e) {
    let { sizePopupArrow: t, borderRadiusXS: n, borderRadiusOuter: r } = e,
      o = t / 2,
      a = 0,
      i = o,
      l = (r * 1) / Math.sqrt(2),
      s = o - r * (1 - 1 / Math.sqrt(2)),
      c = o - n * (1 / Math.sqrt(2)),
      u = r * (Math.sqrt(2) - 1) + n * (1 / Math.sqrt(2)),
      m = 2 * o - c,
      f = u,
      d = 2 * o - l,
      b = s,
      v = 2 * o - a,
      x = i,
      p = o * Math.sqrt(2) + r * (Math.sqrt(2) - 2),
      h = r * (Math.sqrt(2) - 1),
      g = `polygon(${h}px 100%, 50% ${h}px, ${2 * o - h}px 100%, ${h}px 100%)`,
      y = `path('M ${a} ${i} A ${r} ${r} 0 0 0 ${l} ${s} L ${c} ${u} A ${n} ${n} 0 0 1 ${m} ${f} L ${d} ${b} A ${r} ${r} 0 0 0 ${v} ${x} Z')`
    return { arrowShadowWidth: p, arrowPath: y, arrowPolygon: g }
  }
  var C2 = (e, t, n) => {
    let {
        sizePopupArrow: r,
        arrowPolygon: o,
        arrowPath: a,
        arrowShadowWidth: i,
        borderRadiusXS: l,
        calc: s
      } = e,
      c = {
        content: '""',
        position: 'absolute',
        width: i,
        height: i,
        bottom: 0,
        insetInline: 0,
        margin: 'auto',
        borderRadius: { _skip_check_: !0, value: `0 0 ${an(l)} 0` },
        transform: 'translateY(50%) rotate(-135deg)',
        zIndex: 0,
        background: 'transparent'
      }
    return (
      n && (c.boxShadow = n),
      {
        pointerEvents: 'none',
        width: r,
        height: r,
        overflow: 'hidden',
        '&::before': {
          position: 'absolute',
          bottom: 0,
          insetInlineStart: 0,
          width: r,
          height: s(r).div(2).equal(),
          background: t,
          clipPath: { _multi_value_: !0, value: [o, a] },
          content: '""'
        },
        '&::after': c
      }
    )
  }
  var N0 = 8
  function hd(e) {
    let { contentRadius: t, limitVerticalRadius: n } = e,
      r = t > 12 ? t + 2 : 12
    return { arrowOffsetHorizontal: r, arrowOffsetVertical: n ? N0 : r }
  }
  function pd(e, t) {
    return e ? t : {}
  }
  var Y3 = (e, t, n) => {
      let {
          componentCls: r,
          boxShadowPopoverArrow: o,
          arrowOffsetVertical: a,
          arrowOffsetHorizontal: i,
          antCls: l
        } = e,
        [s] = Pl(l, 'tooltip'),
        {
          arrowDistance: c = 0,
          arrowPlacement: u = { left: !0, right: !0, top: !0, bottom: !0 },
          arrowShadow: m = !0
        } = n || {}
      return {
        [r]: {
          [`${r}-arrow`]: [
            {
              position: 'absolute',
              zIndex: 1,
              display: 'block',
              ...C2(e, t, m ? o : !1),
              '&:before': { background: t }
            }
          ],
          ...pd(!!u.top, {
            [[
              `&-placement-top > ${r}-arrow`,
              `&-placement-topLeft > ${r}-arrow`,
              `&-placement-topRight > ${r}-arrow`
            ].join(',')]: {
              bottom: c,
              transform: 'translateY(100%) rotate(180deg)'
            },
            [`&-placement-top > ${r}-arrow`]: {
              left: { _skip_check_: !0, value: '50%' },
              transform: 'translateX(-50%) translateY(100%) rotate(180deg)'
            },
            '&-placement-topLeft': {
              [s('arrow-offset-x')]: i,
              [`> ${r}-arrow`]: { left: { _skip_check_: !0, value: i } }
            },
            '&-placement-topRight': {
              [s('arrow-offset-x')]: `calc(100% - ${an(i)})`,
              [`> ${r}-arrow`]: { right: { _skip_check_: !0, value: i } }
            }
          }),
          ...pd(!!u.bottom, {
            [[
              `&-placement-bottom > ${r}-arrow`,
              `&-placement-bottomLeft > ${r}-arrow`,
              `&-placement-bottomRight > ${r}-arrow`
            ].join(',')]: { top: c, transform: 'translateY(-100%)' },
            [`&-placement-bottom > ${r}-arrow`]: {
              left: { _skip_check_: !0, value: '50%' },
              transform: 'translateX(-50%) translateY(-100%)'
            },
            '&-placement-bottomLeft': {
              [s('arrow-offset-x')]: i,
              [`> ${r}-arrow`]: { left: { _skip_check_: !0, value: i } }
            },
            '&-placement-bottomRight': {
              [s('arrow-offset-x')]: `calc(100% - ${an(i)})`,
              [`> ${r}-arrow`]: { right: { _skip_check_: !0, value: i } }
            }
          }),
          ...pd(!!u.left, {
            [[
              `&-placement-left > ${r}-arrow`,
              `&-placement-leftTop > ${r}-arrow`,
              `&-placement-leftBottom > ${r}-arrow`
            ].join(',')]: {
              right: { _skip_check_: !0, value: c },
              transform: 'translateX(100%) rotate(90deg)'
            },
            [`&-placement-left > ${r}-arrow`]: {
              top: { _skip_check_: !0, value: '50%' },
              transform: 'translateY(-50%) translateX(100%) rotate(90deg)'
            },
            [`&-placement-leftTop > ${r}-arrow`]: { top: a },
            [`&-placement-leftBottom > ${r}-arrow`]: { bottom: a }
          }),
          ...pd(!!u.right, {
            [[
              `&-placement-right > ${r}-arrow`,
              `&-placement-rightTop > ${r}-arrow`,
              `&-placement-rightBottom > ${r}-arrow`
            ].join(',')]: {
              left: { _skip_check_: !0, value: c },
              transform: 'translateX(-100%) rotate(-90deg)'
            },
            [`&-placement-right > ${r}-arrow`]: {
              top: { _skip_check_: !0, value: '50%' },
              transform: 'translateY(-50%) translateX(-100%) rotate(-90deg)'
            },
            [`&-placement-rightTop > ${r}-arrow`]: { top: a },
            [`&-placement-rightBottom > ${r}-arrow`]: { bottom: a }
          })
        }
      }
    },
    R2 = Y3
  function G3(e, t, n, r) {
    if (r === !1) return { adjustX: !1, adjustY: !1 }
    let o = Al(r) ? r : {},
      a = {}
    switch (e) {
      case 'top':
      case 'bottom':
        ;((a.shiftX = t.arrowOffsetHorizontal * 2 + n),
          (a.shiftY = !0),
          (a.adjustY = !0))
        break
      case 'left':
      case 'right':
        ;((a.shiftY = t.arrowOffsetVertical * 2 + n),
          (a.shiftX = !0),
          (a.adjustX = !0))
        break
    }
    let i = { ...a, ...o }
    return (i.shiftX || (i.adjustX = !0), i.shiftY || (i.adjustY = !0), i)
  }
  var T2 = {
      left: { points: ['cr', 'cl'] },
      right: { points: ['cl', 'cr'] },
      top: { points: ['bc', 'tc'] },
      bottom: { points: ['tc', 'bc'] },
      topLeft: { points: ['bl', 'tl'] },
      leftTop: { points: ['tr', 'tl'] },
      topRight: { points: ['br', 'tr'] },
      rightTop: { points: ['tl', 'tr'] },
      bottomRight: { points: ['tr', 'br'] },
      rightBottom: { points: ['bl', 'br'] },
      bottomLeft: { points: ['tl', 'bl'] },
      leftBottom: { points: ['br', 'bl'] }
    },
    K3 = {
      topLeft: { points: ['bl', 'tc'] },
      leftTop: { points: ['tr', 'cl'] },
      topRight: { points: ['br', 'tc'] },
      rightTop: { points: ['tl', 'cr'] },
      bottomRight: { points: ['tr', 'bc'] },
      rightBottom: { points: ['bl', 'cr'] },
      bottomLeft: { points: ['tl', 'bc'] },
      leftBottom: { points: ['br', 'cl'] }
    },
    Q3 = new Set([
      'topLeft',
      'topRight',
      'bottomLeft',
      'bottomRight',
      'leftTop',
      'leftBottom',
      'rightTop',
      'rightBottom'
    ])
  function z0(e) {
    let {
        arrowWidth: t,
        autoAdjustOverflow: n,
        arrowPointAtCenter: r,
        offset: o,
        borderRadius: a,
        visibleFirst: i
      } = e,
      l = t / 2,
      s = {},
      c = hd({ contentRadius: a, limitVerticalRadius: !0 })
    return (
      Object.keys(T2).forEach((u) => {
        let f = { ...((r && K3[u]) || T2[u]), offset: [0, 0], dynamicInset: !0 }
        switch (((s[u] = f), Q3.has(u) && (f.autoArrow = !1), u)) {
          case 'top':
          case 'topLeft':
          case 'topRight':
            f.offset[1] = -l - o
            break
          case 'bottom':
          case 'bottomLeft':
          case 'bottomRight':
            f.offset[1] = l + o
            break
          case 'left':
          case 'leftTop':
          case 'leftBottom':
            f.offset[0] = -l - o
            break
          case 'right':
          case 'rightTop':
          case 'rightBottom':
            f.offset[0] = l + o
            break
        }
        if (r)
          switch (u) {
            case 'topLeft':
            case 'bottomLeft':
              f.offset[0] = -c.arrowOffsetHorizontal - l
              break
            case 'topRight':
            case 'bottomRight':
              f.offset[0] = c.arrowOffsetHorizontal + l
              break
            case 'leftTop':
            case 'rightTop':
              f.offset[1] = -c.arrowOffsetHorizontal * 2 + l
              break
            case 'leftBottom':
            case 'rightBottom':
              f.offset[1] = c.arrowOffsetHorizontal * 2 - l
              break
          }
        ;((f.overflow = G3(u, c, t, n)), i && (f.htmlRegion = 'visibleFirst'))
      }),
      s
    )
  }
  var Z3 = (e) => `${e}-css-var`,
    gd = Z3
  var A2 = T(O()),
    W3 = A2.default.createContext(!1),
    O2 = W3
  var M2 = T(O()),
    I3 = (e, t) => {
      let n = (r) => (typeof r == 'boolean' ? { show: r } : r || {})
      return M2.default.useMemo(() => {
        let r = n(e),
          o = n(t)
        return { ...o, ...r, show: r.show ?? o.show ?? !0 }
      }, [e, t])
    },
    _2 = I3
  var ha = T(O())
  var w2 = (e) => ({ animationDuration: e, animationFillMode: 'both' }),
    yd = (e, t, n, r, o = !1) => {
      let a = o ? '&' : ''
      return {
        [`
      ${a}${e}-enter,
      ${a}${e}-appear
    `]: { ...w2(r), animationPlayState: 'paused' },
        [`${a}${e}-leave`]: { ...w2(r), animationPlayState: 'paused' },
        [`
      ${a}${e}-enter${e}-enter-active,
      ${a}${e}-appear${e}-appear-active
    `]: { animationName: t, animationPlayState: 'running' },
        [`${a}${e}-leave${e}-leave-active`]: {
          animationName: n,
          animationPlayState: 'running',
          pointerEvents: 'none'
        }
      }
    }
  var N2 = new ct('antFadeIn', {
      '0%': { opacity: 0 },
      '100%': { opacity: 1 }
    }),
    z2 = new ct('antFadeOut', { '0%': { opacity: 1 }, '100%': { opacity: 0 } }),
    D0 = (e, t = !1) => {
      let { antCls: n } = e,
        r = `${n}-fade`,
        o = t ? '&' : ''
      return [
        yd(r, N2, z2, e.motionDurationMid, t),
        {
          [`
        ${o}${r}-enter,
        ${o}${r}-appear
      `]: { opacity: 0, animationTimingFunction: 'linear' },
          [`${o}${r}-leave`]: { animationTimingFunction: 'linear' }
        }
      ]
    }
  var D2 = new ct('antZoomIn', {
      '0%': { transform: 'scale(0.2)', opacity: 0 },
      '100%': { transform: 'scale(1)', opacity: 1 }
    }),
    L2 = new ct('antZoomOut', {
      '0%': { transform: 'scale(1)' },
      '100%': { transform: 'scale(0.2)', opacity: 0 }
    }),
    L0 = new ct('antZoomBigIn', {
      '0%': { transform: 'scale(0.8)', opacity: 0 },
      '100%': { transform: 'scale(1)', opacity: 1 }
    }),
    H0 = new ct('antZoomBigOut', {
      '0%': { transform: 'scale(1)' },
      '100%': { transform: 'scale(0.8)', opacity: 0 }
    }),
    H2 = new ct('antZoomUpIn', {
      '0%': { transform: 'scale(0.8)', transformOrigin: '50% 0%', opacity: 0 },
      '100%': { transform: 'scale(1)', transformOrigin: '50% 0%' }
    }),
    V2 = new ct('antZoomUpOut', {
      '0%': { transform: 'scale(1)', transformOrigin: '50% 0%' },
      '100%': { transform: 'scale(0.8)', transformOrigin: '50% 0%', opacity: 0 }
    }),
    U2 = new ct('antZoomLeftIn', {
      '0%': { transform: 'scale(0.8)', transformOrigin: '0% 50%', opacity: 0 },
      '100%': { transform: 'scale(1)', transformOrigin: '0% 50%' }
    }),
    B2 = new ct('antZoomLeftOut', {
      '0%': { transform: 'scale(1)', transformOrigin: '0% 50%' },
      '100%': { transform: 'scale(0.8)', transformOrigin: '0% 50%', opacity: 0 }
    }),
    j2 = new ct('antZoomRightIn', {
      '0%': {
        transform: 'scale(0.8)',
        transformOrigin: '100% 50%',
        opacity: 0
      },
      '100%': { transform: 'scale(1)', transformOrigin: '100% 50%' }
    }),
    $2 = new ct('antZoomRightOut', {
      '0%': { transform: 'scale(1)', transformOrigin: '100% 50%' },
      '100%': {
        transform: 'scale(0.8)',
        transformOrigin: '100% 50%',
        opacity: 0
      }
    }),
    P2 = new ct('antZoomDownIn', {
      '0%': {
        transform: 'scale(0.8)',
        transformOrigin: '50% 100%',
        opacity: 0
      },
      '100%': { transform: 'scale(1)', transformOrigin: '50% 100%' }
    }),
    q2 = new ct('antZoomDownOut', {
      '0%': { transform: 'scale(1)', transformOrigin: '50% 100%' },
      '100%': {
        transform: 'scale(0.8)',
        transformOrigin: '50% 100%',
        opacity: 0
      }
    }),
    J3 = {
      zoom: { inKeyframes: D2, outKeyframes: L2 },
      'zoom-big': { inKeyframes: L0, outKeyframes: H0 },
      'zoom-big-fast': { inKeyframes: L0, outKeyframes: H0 },
      'zoom-left': { inKeyframes: U2, outKeyframes: B2 },
      'zoom-right': { inKeyframes: j2, outKeyframes: $2 },
      'zoom-up': { inKeyframes: H2, outKeyframes: V2 },
      'zoom-down': { inKeyframes: P2, outKeyframes: q2 }
    },
    V0 = (e, t) => {
      let { antCls: n } = e,
        r = `${n}-${t}`,
        { inKeyframes: o, outKeyframes: a } = J3[t]
      return [
        yd(
          r,
          o,
          a,
          t === 'zoom-big-fast' ? e.motionDurationFast : e.motionDurationMid
        ),
        {
          [`
        ${r}-enter,
        ${r}-appear
      `]: {
            transform: 'scale(0)',
            opacity: 0,
            animationTimingFunction: e.motionEaseOutCirc,
            '&-prepare': { transform: 'none' }
          },
          [`${r}-leave`]: { animationTimingFunction: e.motionEaseInOutCirc }
        }
      ]
    }
  var k2 = '50%',
    e5 = (e) => {
      let {
          calc: t,
          componentCls: n,
          tooltipMaxWidth: r,
          tooltipColor: o,
          tooltipBg: a,
          tooltipBorderRadius: i,
          zIndexPopup: l,
          controlHeight: s,
          dropShadowPopover: c,
          paddingSM: u,
          paddingXS: m,
          arrowOffsetHorizontal: f,
          sizePopupArrow: d,
          antCls: b
        } = e,
        [v, x] = Pl(b, 'tooltip'),
        p = t(i).add(d).add(f).equal(),
        g = {
          minWidth: t(i).mul(2).add(d).equal(),
          minHeight: s,
          padding: `${an(e.calc(u).div(2).equal())} ${an(m)}`,
          color: x('overlay-color', o),
          textAlign: 'start',
          textDecoration: 'none',
          wordWrap: 'break-word',
          backgroundColor: a,
          borderRadius: i,
          boxSizing: 'border-box'
        },
        y = {
          [v('valid-offset-x')]: x('arrow-offset-x', 'var(--arrow-x)'),
          transformOrigin: [
            x('valid-offset-x', k2),
            `var(--arrow-y, ${k2})`
          ].join(' ')
        }
      return [
        {
          [n]: {
            ...f2(e),
            position: 'absolute',
            zIndex: l,
            display: 'block',
            width: 'max-content',
            maxWidth: r,
            visibility: 'visible',
            filter: c,
            ...y,
            '&-hidden': { display: 'none' },
            [v('arrow-background-color')]: a,
            [`${n}-container`]: [g, D0(e, !0)],
            [`&:has(~ ${n}-unique-container)`]: {
              [`${n}-container`]: { border: 'none', background: 'transparent' }
            },
            [[
              '&-placement-topLeft',
              '&-placement-topRight',
              '&-placement-bottomLeft',
              '&-placement-bottomRight'
            ].join(',')]: { minWidth: p },
            [[
              '&-placement-left',
              '&-placement-leftTop',
              '&-placement-leftBottom',
              '&-placement-right',
              '&-placement-rightTop',
              '&-placement-rightBottom'
            ].join(',')]: { [`${n}-inner`]: { borderRadius: e.min(i, N0) } },
            [`${n}-content`]: { position: 'relative' },
            ...cd(e, (S, { darkColor: R }) => ({
              [`&${n}-${S}`]: {
                [`${n}-container`]: { backgroundColor: R },
                [`${n}-arrow`]: { [v('arrow-background-color')]: R }
              }
            })),
            '&-rtl': { direction: 'rtl' }
          }
        },
        R2(e, x('arrow-background-color'), { arrowShadow: !1 }),
        {
          [`${n}-pure`]: {
            position: 'relative',
            maxWidth: 'none',
            margin: e.sizePopupArrow
          }
        },
        {
          [`${n}-unique-container`]: {
            ...g,
            ...y,
            position: 'absolute',
            zIndex: t(l).sub(1).equal(),
            filter: c,
            '&-hidden': { display: 'none' },
            '&-visible': { transition: `all ${e.motionDurationSlow}` }
          }
        }
      ]
    },
    t5 = (e) => ({
      zIndexPopup: e.zIndexPopupBase + 70,
      maxWidth: 250,
      ...hd({ contentRadius: e.borderRadius, limitVerticalRadius: !0 }),
      ...E2(yo(e, { borderRadiusOuter: Math.min(e.borderRadiusOuter, 4) }))
    }),
    vd = (e, t, n = !0) =>
      O0(
        'Tooltip',
        (o) => {
          let {
              borderRadius: a,
              colorTextLightSolid: i,
              colorBgSpotlight: l,
              maxWidth: s
            } = o,
            c = yo(o, {
              tooltipMaxWidth: s,
              tooltipColor: i,
              tooltipBorderRadius: a,
              tooltipBg: l
            })
          return [e5(c), V0(o, 'zoom-big-fast')]
        },
        t5,
        { resetStyle: !1, injectStyle: n }
      )(e, t)
  var n5 = ho.map((e) => `${e}-inverse`)
  function F2(e, t = !0) {
    return t ? [].concat(co(n5), co(ho)).includes(e) : ho.includes(e)
  }
  var $0 = T(O())
  var U0 = (e) => Math.round(Number(e || 0)),
    r5 = (e) => {
      if (e instanceof Ne) return e
      if (e && typeof e == 'object' && 'h' in e && 'b' in e) {
        let { b: t, ...n } = e
        return { ...n, v: t }
      }
      return typeof e == 'string' && /hsb/.test(e) ? e.replace(/hsb/, 'hsv') : e
    },
    Rn = class extends Ne {
      constructor(t) {
        super(r5(t))
      }
      toHsbString() {
        let t = this.toHsb(),
          n = U0(t.s * 100),
          r = U0(t.b * 100),
          o = U0(t.h),
          a = t.a,
          i = `hsb(${o}, ${n}%, ${r}%)`,
          l = `hsba(${o}, ${n}%, ${r}%, ${a.toFixed(a === 0 ? 0 : 2)})`
        return a === 1 ? i : l
      }
      toHsb() {
        let { v: t, ...n } = this.toHsv()
        return { ...n, b: t, a: this.a }
      }
    }
  var B0 = (e) => (e instanceof Rn ? e : new Rn(e)),
    o5 = B0('#1677ff')
  var a5 = T(O())
  var Y2 = T(O())
  var j0 = T(O())
  var i5 = T(O())
  var l5 = T(O())
  var X2 = T(O())
  var p5 = T(O())
  var h5 = T(O())
  var K2 = T(O())
  var G2 = T(O())
  var y5 = (e, t) => e?.replace(/[^0-9a-f]/gi, '').slice(0, t ? 8 : 6) || '',
    v5 = (e, t) => (e ? y5(e, t) : ''),
    P0 = (function () {
      function e(t) {
        if ((wr(this, e), (this.cleared = !1), t instanceof e)) {
          ;((this.metaColor = t.metaColor.clone()),
            (this.colors = t.colors?.map((r) => ({
              color: new e(r.color),
              percent: r.percent
            }))),
            (this.cleared = t.cleared))
          return
        }
        let n = Array.isArray(t)
        ;(n && t.length
          ? ((this.colors = t.map(({ color: r, percent: o }) => ({
              color: new e(r),
              percent: o
            }))),
            (this.metaColor = new Rn(this.colors[0].color.metaColor)))
          : (this.metaColor = new Rn(n ? '' : t)),
          (!t || (n && !this.colors)) &&
            ((this.metaColor = this.metaColor.setA(0)), (this.cleared = !0)))
      }
      return Nr(e, [
        {
          key: 'toHsb',
          value: function () {
            return this.metaColor.toHsb()
          }
        },
        {
          key: 'toHsbString',
          value: function () {
            return this.metaColor.toHsbString()
          }
        },
        {
          key: 'toHex',
          value: function () {
            return v5(this.toHexString(), this.metaColor.a < 1)
          }
        },
        {
          key: 'toHexString',
          value: function () {
            return this.metaColor.toHexString()
          }
        },
        {
          key: 'toRgb',
          value: function () {
            return this.metaColor.toRgb()
          }
        },
        {
          key: 'toRgbString',
          value: function () {
            return this.metaColor.toRgbString()
          }
        },
        {
          key: 'isGradient',
          value: function () {
            return !!this.colors && !this.cleared
          }
        },
        {
          key: 'getColors',
          value: function () {
            return this.colors || [{ color: this, percent: 0 }]
          }
        },
        {
          key: 'toCssString',
          value: function () {
            let { colors: n } = this
            return n
              ? `linear-gradient(90deg, ${n.map((o) => `${o.color.toRgbString()} ${o.percent}%`).join(', ')})`
              : this.metaColor.toRgbString()
          }
        },
        {
          key: 'equals',
          value: function (n) {
            return !n || this.isGradient() !== n.isGradient()
              ? !1
              : this.isGradient()
                ? this.colors.length === n.colors.length &&
                  this.colors.every((r, o) => {
                    let a = n.colors[o]
                    return r.percent === a.percent && r.color.equals(a.color)
                  })
                : this.toHexString() === n.toHexString()
          }
        }
      ])
    })()
  var Q2 = (e) => (e instanceof P0 ? e : new P0(e))
  var bd = (e, t, n) => {
    let r = F2(n),
      [o] = Pl(e, 'tooltip'),
      a = P({ [`${t}-${n}`]: n && r }),
      i = {},
      l = {},
      s = Q2(n).toRgb(),
      u =
        (0.299 * s.r + 0.587 * s.g + 0.114 * s.b) / 255 < 0.5 ? '#FFF' : '#000'
    return (
      n &&
        !r &&
        ((i.background = n),
        (i[o('overlay-color')] = u),
        (l[o('arrow-background-color')] = n)),
      { className: a, overlayStyle: i, arrowStyle: l }
    )
  }
  var b5 = (e) => {
      let {
          prefixCls: t,
          className: n,
          placement: r = 'top',
          title: o,
          color: a,
          overlayInnerStyle: i,
          classNames: l,
          styles: s
        } = e,
        { getPrefixCls: c } = ha.useContext(Ft),
        u = c('tooltip', t),
        m = c(),
        f = gd(u),
        [d, b] = vd(u, f),
        v = bd(m, u, a),
        x = v.arrowStyle,
        p = ha.useMemo(
          () => ({ container: { ...i, ...v.overlayStyle } }),
          [i, v.overlayStyle]
        ),
        h = { ...e, placement: r },
        [g, y] = dd([l], [p, s], { props: h }),
        S = P(f, d, b, u, `${u}-pure`, `${u}-placement-${r}`, n, v.className)
      return ha.createElement(
        'div',
        { className: S, style: x },
        ha.createElement('div', { className: `${u}-arrow` }),
        ha.createElement(
          Qs,
          { ...e, className: d, prefixCls: u, classNames: g, styles: y },
          o
        )
      )
    },
    Z2 = b5
  var S5 = ut.forwardRef((e, t) => {
      let {
          prefixCls: n,
          openClassName: r,
          getTooltipContainer: o,
          color: a,
          children: i,
          afterOpenChange: l,
          arrow: s,
          destroyTooltipOnHide: c,
          destroyOnHidden: u,
          title: m,
          overlay: f,
          trigger: d,
          builtinPlacements: b,
          autoAdjustOverflow: v = !0,
          motion: x,
          getPopupContainer: p,
          placement: h = 'top',
          mouseEnterDelay: g = 0.1,
          mouseLeaveDelay: y = 0.1,
          rootClassName: S,
          styles: R,
          classNames: E,
          onOpenChange: C,
          overlayInnerStyle: M,
          overlayStyle: w,
          overlayClassName: _,
          ...z
        } = e,
        [, U] = Qn(),
        L = e['data-popover-inject'],
        {
          getPopupContainer: V,
          getPrefixCls: F,
          direction: pe,
          ...K
        } = AT('tooltip'),
        {
          className: $e,
          style: ot,
          classNames: ft,
          styles: ze,
          arrow: xt,
          trigger: xe
        } = L ? {} : K,
        ie = _2(s, xt),
        Ee = ie.show,
        Pe = d || xe || 'hover',
        k = p || V,
        he = u ?? !!c,
        De = ut.useContext(O2),
        Ze = Rm('Tooltip'),
        Le = ut.useRef(null),
        at = () => {
          Le.current?.forceAlign()
        }
      ut.useImperativeHandle(t, () => ({
        forceAlign: at,
        nativeElement: Le.current?.nativeElement,
        popupElement: Le.current?.popupElement
      }))
      let [Tn, X] = qa(e.defaultOpen ?? !1, e.open),
        mt = !m && !f && m !== 0,
        qe = (Wn) => {
          ;(X(mt ? !1 : Wn), !mt && C && C(Wn))
        },
        zt = ut.useMemo(
          () =>
            b ||
            z0({
              arrowPointAtCenter: ie?.pointAtCenter ?? !1,
              autoAdjustOverflow: v,
              arrowWidth: Ee ? U.sizePopupArrow : 0,
              borderRadius: U.borderRadius,
              offset: U.marginXXS,
              visibleFirst: !0
            }),
          [ie, b, U, Ee, v]
        ),
        Et = ut.useMemo(() => (m === 0 ? m : f || m || ''), [f, m]),
        Xt = ut.createElement(v2, { space: !0, form: !0 }, Mr(Et) ? Et() : Et),
        We = {
          ...e,
          trigger: Pe,
          builtinPlacements: zt,
          getPopupContainer: k,
          destroyOnHidden: he
        },
        [mr, dt] = dd([ft, E], [ze, R], { props: We }),
        ke = F('tooltip', n),
        ln = F(),
        zr = Tn
      ;((!('open' in e) && mt) || De) && (zr = !1)
      let dr =
          ut.isValidElement(i) && !qT(i)
            ? i
            : ut.createElement('span', null, i),
        pr = dr.props,
        hr =
          !pr.className || typeof pr.className == 'string'
            ? P(pr.className, r || `${ke}-open`)
            : pr.className,
        ne = gd(ke),
        [gr, sn] = vd(ke, ne, !L),
        An = bd(ln, ke, a),
        Fe = An.arrowStyle,
        J = P(ne, gr, sn),
        ge = P(
          _,
          { [`${ke}-rtl`]: pe === 'rtl' },
          An.className,
          S,
          J,
          $e,
          mr.root
        ),
        [Ct, Ce] = jT('Tooltip', z.zIndex),
        On = { ...dt.container, ...M, ...An.overlayStyle },
        Zn = ut.createElement(
          lC,
          {
            unique: !0,
            ...z,
            zIndex: Ct,
            showArrow: Ee,
            placement: h,
            mouseEnterDelay: g,
            mouseLeaveDelay: y,
            prefixCls: ke,
            classNames: {
              root: ge,
              container: mr.container,
              arrow: mr.arrow,
              uniqueContainer: P(J, mr.container)
            },
            styles: {
              root: { ...Fe, ...dt.root, ...ot, ...w },
              container: On,
              uniqueContainer: On,
              arrow: dt.arrow
            },
            ref: Le,
            overlay: Xt,
            visible: zr,
            onVisibleChange: qe,
            afterVisibleChange: l,
            arrowContent: ut.createElement('span', {
              className: `${ke}-arrow-content`
            }),
            motion: {
              motionName: x2(
                ln,
                'zoom-big-fast',
                typeof x?.motionName == 'string' ? x?.motionName : void 0
              ),
              motionDeadline: 1e3
            },
            trigger: Pe,
            builtinPlacements: zt,
            getTooltipContainer: k,
            destroyOnHidden: he
          },
          zr ? Qm(dr, { className: hr }) : dr
        )
      return ut.createElement(Km.Provider, { value: Ce }, Zn)
    }),
    q0 = S5
  q0._InternalPanelDoNotUseOrYouWillBeFired = Z2
  q0.UniqueProvider = Im
  var W2 = q0
  var Sd = T(O()),
    J2 = T(I2())
  function F0() {
    return (
      (F0 = Object.assign
        ? Object.assign.bind()
        : function (e) {
            for (var t = 1; t < arguments.length; t++) {
              var n = arguments[t]
              for (var r in n)
                Object.prototype.hasOwnProperty.call(n, r) && (e[r] = n[r])
            }
            return e
          }),
      F0.apply(this, arguments)
    )
  }
  var E5 = (e, t) =>
      Sd.createElement(xR, F0({}, e, { ref: t, icon: J2.default })),
    C5 = Sd.forwardRef(E5),
    eA = C5
  function R5({ dialog: e }) {
    let [t, n] = (0, bo.useState)(!1)
    return (
      (0, bo.useEffect)(() => {
        if (!t) return
        function r(o) {
          o.key !== 'Escape' ||
            o.isComposing ||
            (o.preventDefault(), o.stopImmediatePropagation(), n(!1))
        }
        return (
          window.addEventListener('keydown', r, !0),
          () => window.removeEventListener('keydown', r, !0)
        )
      }, [t]),
      bo.default.createElement(
        W2,
        {
          title:
            '\u6BCF\u904D\u5148\u5F39\u5171\u4EAB\u6BB5\uFF0C\u518D\u5F39\u52FE\u9009\u8BE5\u904D\u7684\u623F\u5B50\u3002\u603B\u904D\u6570\u542B\u9996\u904D\u3002\u6700\u540E\u4ECE\u7ED3\u5C3E\u533A\u540E\u7684\u5171\u540C\u51FA\u53E3\u7EE7\u7EED\u3002',
          trigger: ['hover', 'focus'],
          placement: 'top',
          open: t,
          onOpenChange: n,
          getPopupContainer: () => e
        },
        bo.default.createElement(
          'button',
          {
            type: 'button',
            'aria-label': '\u53CD\u590D\u623F\u5B50\u8BF4\u660E',
            style: {
              display: 'inline-grid',
              placeItems: 'center',
              width: 22,
              height: 22,
              padding: 0,
              border: 0,
              background: 'transparent',
              color: '#667085',
              fontSize: 15
            }
          },
          bo.default.createElement(eA, { 'aria-hidden': 'true' })
        )
      )
    )
  }
  var xd
  function T5(e) {
    ;(nA(),
      (xd = (0, tA.createRoot)(e)),
      xd.render(bo.default.createElement(R5, { dialog: e.closest('dialog') })))
  }
  function nA() {
    ;(xd?.unmount(), (xd = void 0))
  }
  return fA(A5)
})()

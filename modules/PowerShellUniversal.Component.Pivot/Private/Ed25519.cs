using System;
using System.Numerics;
using System.Security.Cryptography;

namespace PivotToken
{
    /// <summary>
    /// Ed25519 signatures (RFC 8032, PureEdDSA) for the tokens New-UDPivotUserToken signs. .NET has no
    /// Ed25519 (checked on .NET 10), and pivotkit-server takes only EdDSA for tokens of another issuer.
    /// The field and group arithmetic follows TweetNaCl (public domain, tweetnacl.cr.yp.to): sixteen
    /// limbs of 16 bits in longs, conditional swaps by mask instead of branches, the same steps for
    /// every bit of a secret scalar. That makes it constant-time by construction, not by measurement:
    /// the JIT and the garbage collector give no such guarantee. The curve's constants are public; they are computed once with
    /// BigInteger instead of being written down as limbs. Only signing: the server verifies.
    /// </summary>
    public static class Ed25519_SUFFIX
    {
        private static readonly BigInteger P = BigInteger.Pow(2, 255) - 19;
        private static readonly long[] Gf0 = new long[16];
        private static readonly long[] Gf1 = Limbs(BigInteger.One);
        private static readonly long[] D2;
        private static readonly long[] BaseX;
        private static readonly long[] BaseY;

        /// <summary>The group order L, little-endian, as TweetNaCl's modL takes it.</summary>
        private static readonly long[] L =
        {
            0xed, 0xd3, 0xf5, 0x5c, 0x1a, 0x63, 0x12, 0x58, 0xd6, 0x9c, 0xf7, 0xa2, 0xde, 0xf9, 0xde, 0x14,
            0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0x10
        };

        static Ed25519_SUFFIX()
        {
            // d = -121665/121666, the base point's y = 4/5 and its x the even root (RFC 8032 5.1)
            BigInteger d = Mod(-121665 * Inverse(121666));
            BigInteger y = Mod(4 * Inverse(5));
            BigInteger xx = Mod((y * y - 1) * Inverse(d * y * y + 1));
            BigInteger x = BigInteger.ModPow(xx, (P + 3) / 8, P);
            if (Mod(x * x - xx) != 0) x = Mod(x * BigInteger.ModPow(2, (P - 1) / 4, P));
            if (!x.IsEven) x = P - x;
            D2 = Limbs(Mod(2 * d));
            BaseX = Limbs(x);
            BaseY = Limbs(y);
        }

        /// <summary>The 32-byte public key of a 32-byte private key (the seed).</summary>
        public static byte[] PublicKey(byte[] seed)
        {
            CheckSeed(seed);
            byte[] h = SHA512.HashData(seed);
            try
            {
                Clamp(h);
                var p = NewPoint();
                ScalarBase(p, h);
                var pk = new byte[32];
                Pack(pk, p);
                return pk;
            }
            finally
            {
                Array.Clear(h);
            }
        }

        /// <summary>The 64-byte signature of a message with a 32-byte private key (the seed).</summary>
        public static byte[] Sign(byte[] seed, byte[] message)
        {
            CheckSeed(seed);
            if (message == null) throw new ArgumentNullException(nameof(message));
            byte[] h = SHA512.HashData(seed);
            byte[] buffer = null;
            byte[] r = null;
            var x = new long[64];
            try
            {
                Clamp(h);
                var a = NewPoint();
                ScalarBase(a, h);
                var publicKey = new byte[32];
                Pack(publicKey, a);

                // r = SHA-512(prefix || M) mod L, R = rB
                buffer = new byte[32 + message.Length];
                Buffer.BlockCopy(h, 32, buffer, 0, 32);
                Buffer.BlockCopy(message, 0, buffer, 32, message.Length);
                r = SHA512.HashData(buffer);
                Reduce(r);
                var rPoint = NewPoint();
                ScalarBase(rPoint, r);
                var signature = new byte[64];
                Pack(signature, rPoint);

                // k = SHA-512(R || A || M) mod L, S = (r + k * s) mod L
                var kInput = new byte[64 + message.Length];
                Buffer.BlockCopy(signature, 0, kInput, 0, 32);
                Buffer.BlockCopy(publicKey, 0, kInput, 32, 32);
                Buffer.BlockCopy(message, 0, kInput, 64, message.Length);
                byte[] k = SHA512.HashData(kInput);
                Reduce(k);
                for (int i = 0; i < 32; i++) x[i] = r[i];
                for (int i = 0; i < 32; i++)
                    for (int j = 0; j < 32; j++)
                        x[i + j] += k[i] * (long)h[j];
                var s = new byte[32];
                ModL(s, x);
                Buffer.BlockCopy(s, 0, signature, 32, 32);
                return signature;
            }
            finally
            {
                Array.Clear(h);
                Array.Clear(x);
                if (buffer != null) Array.Clear(buffer);
                if (r != null) Array.Clear(r);
            }
        }

        private static void CheckSeed(byte[] seed)
        {
            if (seed == null || seed.Length != 32) throw new ArgumentException("an Ed25519 private key has 32 bytes", nameof(seed));
        }

        private static void Clamp(byte[] h)
        {
            h[0] &= 248;
            h[31] &= 127;
            h[31] |= 64;
        }

        private static BigInteger Mod(BigInteger a)
        {
            BigInteger m = a % P;
            return m.Sign < 0 ? m + P : m;
        }

        private static BigInteger Inverse(BigInteger a) => BigInteger.ModPow(Mod(a), P - 2, P);

        private static long[] Limbs(BigInteger value)
        {
            var o = new long[16];
            for (int i = 0; i < 16; i++) o[i] = (long)((value >> (16 * i)) & 0xffff);
            return o;
        }

        private static long[][] NewPoint() => new[] { new long[16], new long[16], new long[16], new long[16] };

        private static void Set(long[] r, long[] a) => Array.Copy(a, r, 16);

        private static void Carry(long[] o)
        {
            for (int i = 0; i < 16; i++)
            {
                o[i] += 1L << 16;
                long c = o[i] >> 16;
                o[i < 15 ? i + 1 : 0] += c - 1 + (i == 15 ? 37 * (c - 1) : 0);
                o[i] -= c << 16;
            }
        }

        private static void Select(long[] p, long[] q, int b)
        {
            long c = ~(b - 1L);
            for (int i = 0; i < 16; i++)
            {
                long t = c & (p[i] ^ q[i]);
                p[i] ^= t;
                q[i] ^= t;
            }
        }

        private static void Pack25519(byte[] o, int offset, long[] n)
        {
            var m = new long[16];
            var t = new long[16];
            Set(t, n);
            Carry(t);
            Carry(t);
            Carry(t);
            for (int j = 0; j < 2; j++)
            {
                m[0] = t[0] - 0xffed;
                for (int i = 1; i < 15; i++)
                {
                    m[i] = t[i] - 0xffff - ((m[i - 1] >> 16) & 1);
                    m[i - 1] &= 0xffff;
                }
                m[15] = t[15] - 0x7fff - ((m[14] >> 16) & 1);
                int b = (int)((m[15] >> 16) & 1);
                m[14] &= 0xffff;
                Select(t, m, 1 - b);
            }
            for (int i = 0; i < 16; i++)
            {
                o[offset + 2 * i] = (byte)(t[i] & 0xff);
                o[offset + 2 * i + 1] = (byte)((t[i] >> 8) & 0xff);
            }
        }

        private static byte Parity(long[] a)
        {
            var d = new byte[32];
            Pack25519(d, 0, a);
            return (byte)(d[0] & 1);
        }

        private static void Add(long[] o, long[] a, long[] b)
        {
            for (int i = 0; i < 16; i++) o[i] = a[i] + b[i];
        }

        private static void Sub(long[] o, long[] a, long[] b)
        {
            for (int i = 0; i < 16; i++) o[i] = a[i] - b[i];
        }

        private static void Mul(long[] o, long[] a, long[] b)
        {
            var t = new long[31];
            for (int i = 0; i < 16; i++)
                for (int j = 0; j < 16; j++)
                    t[i + j] += a[i] * b[j];
            for (int i = 0; i < 15; i++) t[i] += 38 * t[i + 16];
            Array.Copy(t, o, 16);
            Carry(o);
            Carry(o);
        }

        private static void Invert(long[] o, long[] i)
        {
            var c = new long[16];
            Set(c, i);
            for (int a = 253; a >= 0; a--)
            {
                Mul(c, c, c);
                if (a != 2 && a != 4) Mul(c, c, i);
            }
            Set(o, c);
        }

        private static void PointAdd(long[][] p, long[][] q)
        {
            long[] a = new long[16], b = new long[16], c = new long[16], d = new long[16], t = new long[16];
            long[] e = new long[16], f = new long[16], g = new long[16], h = new long[16];
            Sub(a, p[1], p[0]);
            Sub(t, q[1], q[0]);
            Mul(a, a, t);
            Add(b, p[0], p[1]);
            Add(t, q[0], q[1]);
            Mul(b, b, t);
            Mul(c, p[3], q[3]);
            Mul(c, c, D2);
            Mul(d, p[2], q[2]);
            Add(d, d, d);
            Sub(e, b, a);
            Sub(f, d, c);
            Add(g, d, c);
            Add(h, b, a);
            Mul(p[0], e, f);
            Mul(p[1], h, g);
            Mul(p[2], g, f);
            Mul(p[3], e, h);
        }

        private static void Swap(long[][] p, long[][] q, int b)
        {
            for (int i = 0; i < 4; i++) Select(p[i], q[i], b);
        }

        private static void Pack(byte[] r, long[][] p)
        {
            long[] tx = new long[16], ty = new long[16], zi = new long[16];
            Invert(zi, p[2]);
            Mul(tx, p[0], zi);
            Mul(ty, p[1], zi);
            Pack25519(r, 0, ty);
            r[31] ^= (byte)(Parity(tx) << 7);
        }

        private static void ScalarMult(long[][] p, long[][] q, byte[] s)
        {
            Set(p[0], Gf0);
            Set(p[1], Gf1);
            Set(p[2], Gf1);
            Set(p[3], Gf0);
            for (int i = 255; i >= 0; i--)
            {
                int b = (s[i / 8] >> (i & 7)) & 1;
                Swap(p, q, b);
                PointAdd(q, p);
                PointAdd(p, p);
                Swap(p, q, b);
            }
        }

        private static void ScalarBase(long[][] p, byte[] s)
        {
            var q = NewPoint();
            Set(q[0], BaseX);
            Set(q[1], BaseY);
            Set(q[2], Gf1);
            Mul(q[3], BaseX, BaseY);
            ScalarMult(p, q, s);
        }

        private static void ModL(byte[] r, long[] x)
        {
            long carry;
            for (int i = 63; i >= 32; i--)
            {
                carry = 0;
                int j;
                for (j = i - 32; j < i - 12; j++)
                {
                    x[j] += carry - 16 * x[i] * L[j - (i - 32)];
                    carry = (x[j] + 128) >> 8;
                    x[j] -= carry << 8;
                }
                x[j] += carry;
                x[i] = 0;
            }
            carry = 0;
            for (int j = 0; j < 32; j++)
            {
                x[j] += carry - (x[31] >> 4) * L[j];
                carry = x[j] >> 8;
                x[j] &= 255;
            }
            for (int j = 0; j < 32; j++) x[j] -= carry * L[j];
            for (int i = 0; i < 32; i++)
            {
                x[i + 1] += x[i] >> 8;
                r[i] = (byte)(x[i] & 255);
            }
        }

        /// <summary>A 64-byte hash reduced mod L into its first 32 bytes; the rest is cleared.</summary>
        private static void Reduce(byte[] r)
        {
            var x = new long[64];
            for (int i = 0; i < 64; i++) x[i] = r[i];
            Array.Clear(r);
            ModL(r, x);
            Array.Clear(x);
        }
    }
}

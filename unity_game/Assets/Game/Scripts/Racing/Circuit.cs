using System;
using System.Numerics;
using static System.MathF;

namespace ApexTide
{
    public readonly struct Ramp
    {
        public readonly float Start, Lane, Width, Length, Height;
        public readonly bool Roll;
        public Ramp(float s, float x, float width, float length, float height, bool roll)
        {
            Start = s;
            Lane = x;
            Roll = roll;
            Width = width;
            Height = height;
            Length = length;
        }

        public float Rise(float s)
        {
            float t = Math.Clamp((s - Start) / Length, 0, 1);
            return Height * (Roll ? t * t : t);
        }
    }

    // Coordinates in metres. Arc-length lookup keeps road, AI, collisions and gates in sync.
    public sealed class Circuit
    {
        public const float Edge = 11;
        public readonly int Id;
        public readonly float Length;
        public readonly Ramp[] Ramps;
        public readonly float[] Gates = new float[7];
        public readonly Vector2[] Capsules = new Vector2[15];
        readonly Vector3[] points;
        readonly float metresPerPoint;
        const int Count = 2048;

        public Circuit(int id)
        {
            Id = id;
            var nodes = id == 0 ? new[] {
                V(0,0), V(0,180), V(28,311), V(175,420), V(360,430), V(466,312), V(645,260), V(691,102), V(568,10), V(392,35), V(291,-56), V(321,-197), V(236,-303), V(75,-270), V(0,-137) } : id == 1 ? new[] {
                V(0,0), V(0,180), V(94,334), V(292,374), V(459,466), V(637,416), V(620,251), V(436,119), V(486,47), V(660,-24), V(674,-202), V(502,-295), V(346,-178), V(259,-120), V(139,-241), V(38,-180), V(0,-100) } : new[] {
                V(0,0), V(0,168), V(97,287), V(305,285), V(371,364), V(315,466), V(443,515), V(669,398), V(627,206), V(421,108), V(454,32), V(640,27), V(708,-132), V(557,-257), V(413,-202), V(278,-98), V(174,-200), V(47,-238), V(0,-140) };

            var polyline = new Vector3[nodes.Length * 80 + 1];
            var distances = new float[polyline.Length];
            for (int i = 0; i < polyline.Length; i++)
            {
                int k = i / 80;
                Vector3 a = nodes[(k + nodes.Length - 1) % nodes.Length];
                Vector3 b = nodes[k % nodes.Length];
                Vector3 c = nodes[(k + 1) % nodes.Length];
                Vector3 d = nodes[(k + 2) % nodes.Length];
                float t = i % 80 / 80f;
                polyline[i] = .5f * (2*b + t*((c-a) + t*((2*a - 5*b + 4*c - d) + t*(3*(b-c)+d-a))));
                if (i > 0)
                    distances[i] = distances[i-1] + Vector3.Distance(polyline[i-1], polyline[i]);
            }
            Length = distances[distances.Length - 1];
            metresPerPoint = Length / Count;
            points = new Vector3[Count + 1];
            int next = 1;
            for (int i = 0; i < Count; i++)
            {
                float s = i * metresPerPoint;
                while (distances[next] < s) next++;
                float phase = i * 2 * PI / Count;
                points[i] = Vector3.Lerp(polyline[next-1], polyline[next],
                    (s - distances[next-1]) / (distances[next] - distances[next-1]));
                points[i].Y = (1 - Cos(phase)) * (6 + id * 4 + 4 * Sin(phase * 3));
            }
            points[Count] = points[0];
            for (int i = 0; i < Gates.Length; i++) Gates[i] = Length * (i + 1) / (Gates.Length + 1);
            int[] lanes = {0,-5,5,0,5,-11,0,5,-5,4,-4,0,5,-5,0};
            for (int i = 0; i < Capsules.Length; i++)
                Capsules[i] = new Vector2((i + .5f) * Length / Capsules.Length, lanes[i]);
            Ramps = new[] { new Ramp(146, 0, 9, 23, 3.6f, false), new Ramp(.49f * Length, -4, 8, 21, 4.1f, true),
                new Ramp(.755f * Length, 3.8f, 8, 24, 4.2f, false) };
        }

        static Vector3 V(int x, int z) => new Vector3(x, 0, z);

        public Vector3 Center(float s)
        {
            float coord = s / metresPerPoint;
            coord -= Floor(coord / Count) * Count;
            int n = Math.Clamp((int)coord, 0, Count-1);
            return Vector3.Lerp(points[n], points[n+1], coord - n);
        }
        public Vector3 Forward(float s) => Vector3.Normalize(Center(s + 3) - Center(s - 3));
        public Vector3 Right(float s) => Vector3.Normalize(Vector3.Cross(Vector3.UnitY, Forward(s)));
        public Vector3 At(float s, float lane = 0) => Center(s) + lane * Right(s);
        public float Turn(float s)
        {
            var a = Forward(s-7);
            var b = Forward(s+7);
            return (b.X * a.Z - a.X * b.Z) / 14;
        }

        public float Divider(float s) => 7 * Math.Clamp((122 - Abs(s - .34f * Length)) / 50, 0, 1);
        public float Width(float s) => Edge + 8 * Math.Clamp((178 - Abs(s - .34f * Length)) / 50, 0, 1);
        public bool InsideTunnel(float s) => Id == 0 && s >= .57f * Length && s < .65f * Length;
    }
}

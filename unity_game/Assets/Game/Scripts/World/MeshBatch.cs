using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace ApexTide
{
    // Chunked geometry. Each chunk shares a material and has independent frustum bounds.
    internal sealed class MeshBatch
    {
        readonly List<Vector3> points = new List<Vector3>();
        readonly List<Color> colors = new List<Color>();
        readonly List<Vector4> finish = new List<Vector4>();
        readonly List<int> triangles = new List<int>();
        static readonly Vector3 Up = Vector3.up;

        public static Color RGB(int hex) => new Color32((byte)(hex >> 16), (byte)(hex >> 8), (byte)hex, 255);
        public static Vector3 Point(Circuit c, float s, float x=0, float y=0)
        {
            var p = c.At(s, x);
            return new Vector3(p.X, p.Y + y, p.Z);
        }
        public static Vector3 Direction(Circuit c, float s) => (Point(c,s+2)-Point(c,s-2)).normalized;
        public static Quaternion Orientation(Circuit c,float s) => Quaternion.LookRotation(Direction(c,s));

        public void Face(Vector3 a, Vector3 b, Vector3 c, Vector3 d, int tint, float glow=0, float detail=0)
        {
            int i = points.Count;
            points.Add(a); points.Add(b); points.Add(c); points.Add(d);
            var color = RGB(tint).linear;
            var settings = new Vector4(detail == -1 ? .55f : .85f, .16f, glow, detail);
            for (int j = 0; j < 4; j++) { colors.Add(color); finish.Add(settings); }
            triangles.Add(i); triangles.Add(i+1); triangles.Add(i+2);
            triangles.Add(i+2); triangles.Add(i+3); triangles.Add(i);
        }

        public void Box(Vector3 center, Vector3 size, Quaternion rotation, int tint, float glow=0, float detail=0)
        {
            Vector3 a=rotation*Vector3.right*size.x*.5f, b=rotation*Up*size.y*.5f, c=rotation*Vector3.forward*size.z*.5f;
            Face(center-a-b-c, center-a+b-c, center+a+b-c, center+a-b-c, tint, glow, detail);
            Face(center-a-b+c, center+a-b+c, center+a+b+c, center-a+b+c, tint, glow, detail);
            Face(center+a-b+c, center+a-b-c, center+a+b-c, center+a+b+c, tint, glow, detail);
            Face(center-a-b+c, center-a+b+c, center-a+b-c, center-a-b-c, tint, glow, detail);
            Face(center-a+b+c, center+a+b+c, center+a+b-c, center-a+b-c, tint, glow);
            Face(center-a-b+c, center-a-b-c, center+a-b-c, center+a-b+c, tint, glow);
        }

        public void Beam(Vector3 a, Vector3 b, float w, int tint, float glow=0)
        {
            Vector3 line=b-a;
            if (line.sqrMagnitude < .0001f) return;
            Box((a+b)*.5f,new Vector3(w,w,line.magnitude),Quaternion.FromToRotation(Vector3.forward,line),tint,glow);
        }

        public Mesh Build(string name)
        {
            var mesh = new Mesh { name = name };
            if (points.Count >= 65535) mesh.indexFormat=IndexFormat.UInt32;
            mesh.SetVertices(points);
            mesh.SetColors(colors);
            mesh.SetUVs(0,finish);
            mesh.SetTriangles(triangles, 0);
            mesh.RecalculateNormals();
            mesh.UploadMeshData(true);
            points.Clear(); triangles.Clear(); colors.Clear(); finish.Clear();
            return mesh;
        }
    }
}

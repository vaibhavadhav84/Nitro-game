using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using static ApexTide.MeshBatch;

namespace ApexTide
{
    internal sealed class CircuitView : System.IDisposable
    {
        public readonly GameObject Root = new GameObject("Apex Tide");
        public readonly Material Road, Pulse;
        public readonly Camera Lens;
        readonly List<Object> assets = new List<Object>();
        readonly Transform[] tokens;
        readonly VehicleView[] cars;
        readonly Circuit track;
        readonly Race race;
        readonly bool low;
        readonly MeshBatch geometry = new MeshBatch();
        readonly System.Random rnd = new System.Random(87);
        readonly int neon, accent, ground;
        readonly Material sky;

        public T Own<T>(T asset) where T : Object { assets.Add(asset); return asset; }
        public GameObject Child(string name)
        {
            var go = new GameObject(name);
            go.transform.SetParent(Root.transform,false);
            return go;
        }

        public Transform Draw(string name, Mesh mesh, Material surface, bool shadows=true)
        {
            var go = Child(name);
            go.AddComponent<MeshFilter>().sharedMesh = mesh;
            var renderer = go.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = surface;
            renderer.shadowCastingMode = shadows && !low ? ShadowCastingMode.On : ShadowCastingMode.Off;
            renderer.receiveShadows = !low;
            return go.transform;
        }

        public CircuitView(Race race)
        {
            this.race=race;
            low=race.Options.low;
            track=race.Track;
            int id=track.Id;
            neon = id==1 ? 0xffcc37 : 0x36ecf8;
            accent = id==0 ? 0xf5348e : 0xff5e31;
            ground = id==1 ? 0xd28c54 : id==0 ? 0x342f60 : 0x28729d;
            var zenith=RGB(id==0 ? 0x37206e : id==1 ? 0x489aca : 0x5065ad);
            var sunset=RGB(id==0 ? 0xff785e : id==1 ? 0xffdc9e : 0xff9857);
            sky=Own(new Material(Resources.Load<Shader>("Afterglow")));
            Road=Own(new Material(Resources.Load<Shader>("Velocity")) { enableInstancing=true });
            Pulse=Own(new Material(Resources.Load<Shader>("Pulse")));
            foreach (var mat in new[] { Road,sky })
            {
                mat.SetColor("_Sky",zenith);
                mat.SetColor("_Sun",sunset);
            }
            RenderSettings.skybox=sky;
            RenderSettings.fog=true;
            RenderSettings.fogMode=FogMode.ExponentialSquared;
            RenderSettings.fogColor=Color.Lerp(sunset,zenith,.4f);
            RenderSettings.fogDensity=low ? .0038f : .0024f;
            var light=Child("Key").AddComponent<Light>();
            light.type=LightType.Directional;
            light.color=Color.Lerp(sunset,Color.white,.61f);
            light.intensity=1.3f;
            light.transform.rotation=Quaternion.Euler(44,155,0);
            light.shadows=low ? LightShadows.None : LightShadows.Hard;
            light.shadowStrength=.65f;
            RenderSettings.sun=light;
            Lens=Child("Chase").AddComponent<Camera>();
            Lens.tag="MainCamera";
            Lens.gameObject.AddComponent<AudioListener>();
            Lens.nearClipPlane=.08f;
            Lens.farClipPlane=low ? 520 : 830;
            Lens.allowHDR=false;
            Lens.clearFlags=CameraClearFlags.Skybox;
            Lens.useOcclusionCulling=true;
            BuildRoad();
            BuildScenery();
            tokens=new Transform[track.Capsules.Length];
            const int steps=22;
            for(int j=0;j<steps;j++)
            {
                float a=2*Mathf.PI*j/steps, b=2*Mathf.PI*(j+1)/steps;
                Vector3 u=new Vector3(Mathf.Cos(a),Mathf.Sin(a),0),v=new Vector3(Mathf.Cos(b),Mathf.Sin(b),0);
                geometry.Face(u,v,v*.82f,u*.82f,0x31cbee,2);
            }
            geometry.Box(Vector3.zero,new Vector3(.42f,1,.42f),Quaternion.Euler(28,0,22),0x9cfcff,2);
            Mesh token=Own(geometry.Build("Boost capsule"));
            for(int i=0;i<tokens.Length;i++)tokens[i]=Draw("Boost",token,Road,false);
            cars=new VehicleView[race.Grid.Length];
            var models=new Dictionary<int,VehicleView.Model>();
            for(int i=0;i<cars.Length;i++)
            {
                int car=i==0 ? race.Options.car : (i+1)%3;
                int key=car+(low||i>0 ? 3:0);
                if(!models.TryGetValue(key,out var model))
                    models[key]=model=new VehicleView.Model(this,car,key>=3);
                cars[i]=new VehicleView(this,race,race.Grid[i],model);
            }
        }

        void Commit(string name, bool cast=false) => Draw(name,Own(geometry.Build(name)),Road,cast);

        void BuildRoad()
        {
            int n=Mathf.CeilToInt(track.Length/(low?4:2.7f));
            Vector3 P(float s,float x,float h=0) => Point(track,s,x,h);
            for(int i=0;i<n;i++)
            {
                float a=track.Length*i/n, b=track.Length*(i+1)/n;
                float w=track.Width(a), v=track.Width(b);
                geometry.Face(P(a,-w),P(b,-v),P(b,v),P(a,w),track.Id==1?0x645565:0x353451,0,-1);
                for(int side=-1;side<=1;side+=2)
                {
                    float x=side*w,y=side*v;
                    geometry.Face(P(a,x,-.65f),P(a,x,1),P(b,y,1),P(b,y,-.65f),0x353654);
                    geometry.Face(P(a,x,1),P(b,y,1),P(b,y+side*.81f,1),P(a,x+side*.81f,1),0x7e7790);
                    geometry.Face(P(a,x-.05f*side,.78f),P(a,x-.05f*side,.94f),P(b,y-.05f*side,.94f),P(b,y-.05f*side,.78f),side==1?accent:neon,1.6f);
                    geometry.Face(P(a,x-side,.025f),P(b,y-side,.025f),P(b,y-side*.83f,.025f),P(a,x-side*.83f,.025f),0xffcd68,.45f);
                    if(i%4<2)
                        geometry.Face(P(a,x*.33f,.026f),P(b,y*.33f,.026f),P(b,y*.33f+.18f,.026f),P(a,x*.33f+.18f,.026f),0xcbcddd,.55f);
                    float da=side*track.Divider(a),db=side*track.Divider(b);
                    if(da!=0||db!=0)
                    {
                        geometry.Face(P(a,da),P(a,da,1.4f),P(b,db,1.4f),P(b,db),0x342352);
                        geometry.Beam(P(a,da,1.4f),P(b,db,1.4f),.16f,accent,1.6f);
                    }
                    if(track.InsideTunnel(a))
                    {
                        geometry.Face(P(a,x),P(a,x,12),P(b,y,12),P(b,y),0x1f233f);
                        geometry.Face(P(a,x,12),P(b,y,12),P(b,0,12),P(a,0,12),0x12142c);
                        if(i%4==0)
                        {
                            geometry.Beam(P(a,x-.3f*side,1),P(a,x-.3f*side,11.8f),.26f,neon,2);
                            geometry.Beam(P(a,x,11.8f),P(a,0,11.8f),.25f,neon,2);
                        }
                    }
                    float turn=track.Turn(a);
                    if(i%4==0&&turn*side<-.006f)
                    {
                        var center=P(a,x,2);
                        var d=Direction(track,a);
                        geometry.Beam(center-d*1.1f,center+d*.85f+Vector3.up,.34f,0xffb640,2);
                        geometry.Beam(center-d*1.1f,center+d*.85f-Vector3.up,.34f,0xffb640,2);
                    }
                    if(i%10==0)
                    {
                        geometry.Box(P(a,x,-12),new Vector3(1.45f,24,2),Orientation(track,a),0x464563);
                        if(track.Id!=1 && a>track.Length*.12f && a<track.Length*.23f)
                        {
                            geometry.Beam(P(a,x+side,0),P(a,x+side,21),.72f,0x666780);
                            geometry.Beam(P(a,x+side,21),P(a+22,x,1),.19f,neon,.75f);
                            geometry.Beam(P(a,x+side,21),P(a-22,x,1),.19f,neon,.75f);
                        }
                    }
                }
                if(i%48==47||i==n-1)Commit("Highway");
            }
            foreach(var ramp in track.Ramps)
            {
                Vector3 Rise(int k,float edge) {
                    float s=ramp.Start+ramp.Length*k/12;
                    return P(s,ramp.Lane+ramp.Width*edge*.5f,ramp.Rise(s)+.065f);
                }
                for(int k=0;k<12;k++)
                {
                    geometry.Face(Rise(k,-1),Rise(k+1,-1),Rise(k+1,1),Rise(k,1),0x29324c);
                    for(int side=-1;side<=1;side+=2)
                    {
                        geometry.Beam(Rise(k,side),Rise(k+1,side),.25f,ramp.Roll?accent:neon,1.8f);
                        if(k%3==0)geometry.Beam(Rise(k,.8f*side),Rise(k+1,0),.46f,0xff8034,2);
                    }
                }
            }
            for(int i=-1;i<track.Gates.Length;i++)
            {
                float s=i<0 ? 0 : track.Gates[i],w=track.Width(s)+.7f;
                float height=i<0?8.4f:15;
                for(int side=-1;side<=1;side+=2){
                    geometry.Beam(P(s,side*w),P(s,side*w,height),1.05f,0x34394e);
                    geometry.Beam(P(s,side*(w-.64f)),P(s,side*(w-.64f),height),.23f,neon,1.8f);
                }
                geometry.Beam(P(s,-w,height),P(s,w,height),1.32f,0x393653);
                geometry.Beam(P(s,-w,height-.83f),P(s,w,height-.83f),.21f,i<0?accent:neon,2);
                if(i<0)for(int x=-11;x<11;x++)for(int y=0;y<2;y++)
                    geometry.Box(P(0,x+.5f,height-.55f+y),new Vector3(1,1,1.5f),Orientation(track,0),(x+y)%2==0?0xeae4fd:0x161529,.4f);
            }
            Commit("Launch and timing",true);
        }

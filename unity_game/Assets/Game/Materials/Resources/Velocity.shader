Shader "ApexTide/Velocity" {
 Properties {
    _Paint("Paint", Color) = (1,1,1,1)
    _Brake("Brake", Range(0,1)) = 0
    _Sky("Sky", Color) = (0.22,0.31,0.65,1)
    _Sun("Sun", Color) = (1,0.42,0.29,1)
 }
 SubShader {
    Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry" }
    Cull Off
    HLSLINCLUDE
    #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
    CBUFFER_START(UnityPerMaterial)
       half4 _Paint, _Sky, _Sun;
       half _Brake;
    CBUFFER_END
    ENDHLSL
    Pass {
       Name "Race"
       Tags { "LightMode"="UniversalForward" }
       HLSLPROGRAM
       #pragma target 3.0
       #pragma vertex vert
       #pragma fragment frag
       #pragma multi_compile_fog
       #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
       #pragma multi_compile_instancing
       #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
       struct Attributes {
         float3 vertex:POSITION;
         float3 normal:NORMAL;
         half3 color:COLOR;
         half4 finish:TEXCOORD0;
         UNITY_VERTEX_INPUT_INSTANCE_ID
       };
       struct Varyings {
         float4 position:SV_POSITION;
         float3 world:TEXCOORD0;
         half3 normal:TEXCOORD1;
         half3 color:COLOR;
         half4 finish:TEXCOORD2;
         half fog:TEXCOORD3;
       };
       Varyings vert(Attributes i){
         UNITY_SETUP_INSTANCE_ID(i);
         Varyings o;
         o.world=TransformObjectToWorld(i.vertex);
         o.position=TransformWorldToHClip(o.world);
         o.normal=TransformObjectToWorldNormal(i.normal);
         o.color=i.color; o.finish=i.finish;
         o.fog=ComputeFogFactor(o.position.z);
         return o;
       }
       half noise(float2 p){
          float3 q=frac(p.xyx*.1031);
          q+=dot(q,q.yzx+33.33);
          return frac((q.x+q.y)*q.z);
       }
       half4 frag(Varyings i):SV_Target {
         half3 v=GetWorldSpaceNormalizeViewDir(i.world);
         half3 n=normalize(i.normal);
         n*=dot(n,v)<0?-1:1;
         half3 base=i.color*lerp(half3(1,1,1),_Paint.rgb,saturate(i.finish.w));
         if(i.finish.w<-1.5){
            float2 cell=float2((i.world.x+i.world.z)/2.7,i.world.y/3.4);
            float2 uv=frac(cell);
            half h=noise(floor(cell));
            half window=(uv.x>.11 && uv.y>.38 && uv.y<.94 && h>.53)?1:0;
            base+=lerp(half3(.24,.69,1),half3(1,.55,.24),h)*window*.68;
         }
         else if(i.finish.w<-.5){
            half grain=noise(floor(i.world.xz*30));
            base*=.86+.3*grain;
         }
         Light key=GetMainLight(TransformWorldToShadowCoord(i.world));
         half3 spec=reflect(-v,n);
         half hemi=saturate(n.y*.55+.45);
         half rough=max(.05h,i.finish.x);
         half metal=i.finish.y;
         half3 diff=base*(.2+hemi*.38+key.color*saturate(dot(n,key.direction))*key.shadowAttenuation);
         half3 sky=lerp(_Sun.rgb,_Sky.rgb,saturate(spec.y*3+.1));
         sky*=.18+.82*smoothstep(-.2,.03,spec.y);
         sky+=half3(.5,.56,.74)*smoothstep(.94,1.,sin(13*spec.y+3*spec.x));
         half shine=pow(saturate(dot(spec,key.direction)),lerp(90,6,rough));
         half fres=pow(1-saturate(dot(v,n)),4);
         half3 glaze=(sky*(.08+metal*.24+fres*.72)+shine*2*key.color)*(1-rough);
         half emit=i.finish.z;
         half3 led=base*abs(emit);
         if(emit<0) led+=_Brake*(-emit)*(base*2+half3(.5,.08,.025));
         return half4(MixFog(diff+glaze+led,i.fog),1);
       }
       ENDHLSL
    }
    Pass {
       Name "ShadowCaster"
       Tags { "LightMode"="ShadowCaster" }
       ColorMask 0
       HLSLPROGRAM
       #pragma vertex vert
       #pragma fragment frag
       #pragma multi_compile_instancing
       struct ShadowInput { float3 p:POSITION; UNITY_VERTEX_INPUT_INSTANCE_ID };
       float4 vert(ShadowInput i):SV_POSITION {
         UNITY_SETUP_INSTANCE_ID(i);
         return TransformObjectToHClip(i.p);
       }
       half4 frag():SV_Target {return 0;}
       ENDHLSL
    }
 }
}

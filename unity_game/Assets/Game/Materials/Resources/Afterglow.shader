Shader "ApexTide/Afterglow" {
 Properties {
    _Sky("Zenith",Color) = (.27,.21,.66,1)
    _Sun("Horizon",Color) = (1,.49,.4,1)
 }
 SubShader {
    Tags { "RenderPipeline"="UniversalPipeline" "Queue"="Background" "RenderType"="Background" "PreviewType"="Skybox" }
    Pass {
       Cull Off ZWrite Off
       HLSLPROGRAM
       #pragma vertex vert
       #pragma fragment frag
       #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
       CBUFFER_START(UnityPerMaterial)
           half4 _Sky, _Sun;
       CBUFFER_END
       struct V {float4 p:SV_POSITION; float3 d:TEXCOORD0;};
       V vert(float3 p:POSITION){V o; o.p=TransformObjectToHClip(p); o.d=p; return o;}
       half4 frag(V i):SV_Target{
          float3 d=normalize(i.d);
          float r=distance(d,normalize(float3(-.18,.17,1)));
          half3 c=lerp(_Sun.rgb,_Sky.rgb,smoothstep(.005,.58,abs(d.y)));
          c+=half3(1,.63,.28)*(.53*exp(-r*7)+smoothstep(.0,.006,.068-r));
          return half4(c,1);
       }
       ENDHLSL
    }
 }
}

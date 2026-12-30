Shader "ApexTide/Pulse" {
 Properties { _Color("Color",Color)=(1,1,1,1) }
 SubShader {
   Tags { "RenderPipeline"="UniversalPipeline" "Queue"="Transparent" "RenderType"="Transparent" }
   Pass {
     Blend SrcAlpha OneMinusSrcAlpha
     ZWrite Off Cull Off
     HLSLPROGRAM
     #pragma vertex vert
     #pragma fragment frag
     #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
     CBUFFER_START(UnityPerMaterial)
        half4 _Color;
     CBUFFER_END
     struct V {float4 p:SV_POSITION; half4 c:COLOR; float2 uv:TEXCOORD0;};
     V vert(float3 p:POSITION,half4 color:COLOR,float2 uv:TEXCOORD0){
       V o; o.p=TransformObjectToHClip(p); o.c=color*_Color; o.uv=uv; return o;
     }
     half4 frag(V i):SV_Target {half4 c=i.c; c.a*=saturate(1.0-length(i.uv-.5)*2);return c;}
     ENDHLSL
   }
 }
}

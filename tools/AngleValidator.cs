// Compile the actual vertex program and capture its four vec3 outputs.
// The arrays hold three columns of the joint matrix and a translation.
// Capturing before rasterization tests the pose numerically, including
// shadows and hidden pieces that would be hard to check in a screenshot.
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;

namespace Voraxis {
public static class AngleValidator {
    const string E="libEGL.dll", G="libGLESv2.dll";
    const int EGL_NONE=0x3038;
    const int VERTEX=0x8B31, FRAGMENT=0x8B30, FLOAT=0x1406;
    const int ARRAY=0x8892, FEEDBACK=0x8C8E, DISCARD=0x8C89;
    static readonly string[] Outputs={"a","b","c","d"};

    [DllImport(E)] static extern IntPtr eglGetPlatformDisplayEXT(int type,IntPtr d,int[] attrs);
    [DllImport(E)] static extern int eglInitialize(IntPtr d,out int major,out int minor);
    [DllImport(E)] static extern int eglGetError();
    [DllImport(E)] static extern int eglChooseConfig(IntPtr d,int[] attrs,out IntPtr config,int n,out int count);
    [DllImport(E)] static extern IntPtr eglCreateContext(IntPtr d,IntPtr config,IntPtr share,int[] attrs);
    [DllImport(E)] static extern IntPtr eglCreatePbufferSurface(IntPtr d,IntPtr config,int[] attrs);
    [DllImport(E)] static extern int eglMakeCurrent(IntPtr d,IntPtr draw,IntPtr read,IntPtr context);
    [DllImport(E)] static extern int eglDestroySurface(IntPtr d,IntPtr surface);
    [DllImport(E)] static extern int eglDestroyContext(IntPtr d,IntPtr context);
    [DllImport(E)] static extern int eglTerminate(IntPtr d);

    [DllImport(G)] static extern IntPtr glGetString(int name);
    [DllImport(G)] static extern int glGetError();
    [DllImport(G)] static extern int glCreateShader(int type);
    [DllImport(G)] static extern void glShaderSource(int shader,int count,string[] src,IntPtr length);
    [DllImport(G)] static extern void glCompileShader(int shader);
    [DllImport(G)] static extern void glGetShaderiv(int s,int pname,out int value);
    [DllImport(G)] static extern void glGetShaderInfoLog(int s,int n,out int length,StringBuilder log);
    [DllImport(G)] static extern void glDeleteShader(int shader);
    [DllImport(G)] static extern int glCreateProgram();
    [DllImport(G)] static extern void glAttachShader(int program,int shader);
    [DllImport(G)] static extern void glTransformFeedbackVaryings(int p,int n,string[] names,int mode);
    [DllImport(G)] static extern void glLinkProgram(int program);
    [DllImport(G)] static extern void glGetProgramiv(int p,int pname,out int value);
    [DllImport(G)] static extern void glGetProgramInfoLog(int p,int n,out int length,StringBuilder log);
    [DllImport(G)] static extern void glUseProgram(int program);
    [DllImport(G)] static extern void glDeleteProgram(int program);
    [DllImport(G)] static extern void glGetActiveAttrib(int p,int i,int n,out int len,out int size,out int type,StringBuilder name);
    [DllImport(G)] static extern int glGetAttribLocation(int p,string name);
    [DllImport(G)] static extern void glGetActiveUniform(int p,int i,int n,out int len,out int size,out int type,StringBuilder name);
    [DllImport(G)] static extern int glGetUniformLocation(int p,string name);
    [DllImport(G)] static extern void glUniform3fv(int location,int count,float[] values);
    [DllImport(G)] static extern void glGenBuffers(int n,out int buffer);
    [DllImport(G)] static extern void glBindBuffer(int target,int buffer);
    [DllImport(G)] static extern void glBindBufferBase(int target,int index,int buffer);
    [DllImport(G)] static extern void glBufferData(int target,IntPtr bytes,float[] data,int usage);
    [DllImport(G)] static extern void glDeleteBuffers(int n,ref int buffer);
    [DllImport(G)] static extern void glVertexAttribPointer(int index,int size,int type,byte normalized,int stride,IntPtr ptr);
    [DllImport(G)] static extern void glEnableVertexAttribArray(int index);
    [DllImport(G)] static extern void glDisableVertexAttribArray(int index);
    [DllImport(G)] static extern void glEnable(int cap);
    [DllImport(G)] static extern void glDisable(int cap);
    [DllImport(G)] static extern void glBeginTransformFeedback(int mode);
    [DllImport(G)] static extern void glDrawArrays(int mode,int first,int count);
    [DllImport(G)] static extern void glEndTransformFeedback();
    [DllImport(G)] static extern IntPtr glMapBufferRange(int target,IntPtr offset,IntPtr bytes,int access);
    [DllImport(G)] static extern byte glUnmapBuffer(int target);

    static void Egl(bool ok,string stage) {
        if (!ok) throw new Exception(stage+" failed. EGL error 0x"+eglGetError().ToString("X"));
    }
    static void Gl(string stage) {
        int error=glGetError();
        if (error!=0) throw new Exception(stage+" failed. GLES error 0x"+error.ToString("X"));
    }
    static void Attach(int program,int type,string source) {
        int shader=glCreateShader(type);
        try {
            glShaderSource(shader,1,new[]{source},IntPtr.Zero);
            glCompileShader(shader);
            glGetShaderiv(shader,0x8B81,out int ok);
            if (ok==0) {
                var log=new StringBuilder(8192);
                glGetShaderInfoLog(shader,log.Capacity,out _,log);
                throw new Exception("Shader compile failed. "+log);
            }
            glAttachShader(program,shader);
        } finally { glDeleteShader(shader); }
    }
    static float[] Floats(JsonElement array) {
        var result=new float[array.GetArrayLength()];
        int i=0;
        foreach (JsonElement el in array.EnumerateArray()) {
            float value=el.GetSingle();
            if (!float.IsFinite(value)) throw new Exception("Expected finite numbers.");
            result[i++]=value;
        }
        return result;
    }
    static int Buffer(int target,float[] values,List<int> buffers) {
        glGenBuffers(1,out int id);
        buffers.Add(id);
        glBindBuffer(target,id);
        glBufferData(target,(IntPtr)checked(values.Length*4),values,0x88E4);
        return id;
    }
    static void Inputs(int program,JsonElement test,int vertices,List<int> buffers,List<int> enabled) {
        // Only require inputs that survived optimization. A shader used by
        // a stationary structure can legitimately drop its stride and bite.
        glGetProgramiv(program,0x8B89,out int attributes);
        for (int i=0;i<attributes;i++) {
            var key=new StringBuilder(256);
            glGetActiveAttrib(program,i,key.Capacity,out _,out int width,out int type,key);
            string name=key.ToString();
            int location=glGetAttribLocation(program,name);
            if (location<0) continue;
            JsonElement item=test.GetProperty("attributes").GetProperty(name);
            int size=item.GetProperty("size").GetInt32();
            int components=type==FLOAT?1:type-0x8B50+2;
            if (width!=1||size<1||size>4||size!=components)
                throw new Exception("Unexpected attribute type for "+name);
            float[] values=Floats(item.GetProperty("values"));
            if (values.Length==size&&vertices>1) {
                float[] repeated=new float[checked(vertices*size)];
                for (int j=0;j<vertices;j++) Array.Copy(values,0,repeated,j*size,size);
                values=repeated;
            }
            if (values.Length!=vertices*size) throw new Exception("Wrong value count for "+name);
            Buffer(ARRAY,values,buffers);
            glVertexAttribPointer(location,size,FLOAT,0,0,IntPtr.Zero);
            glEnableVertexAttribArray(location);
            enabled.Add(location);
        }
        glGetProgramiv(program,0x8B86,out int uniforms);
        for (int i=0;i<uniforms;i++) {
            var key=new StringBuilder(256);
            glGetActiveUniform(program,i,key.Capacity,out _,out int count,out int type,key);
            string name=key.ToString();
            int location=glGetUniformLocation(program,name);
            if (location<0) continue;
            if (name.EndsWith("[0]")) name=name.Substring(0,name.Length-3);
            float[] values=Floats(test.GetProperty("uniforms").GetProperty(name));
            if (type!=0x8B51||values.Length%3!=0||values.Length<count*3)
                throw new Exception("Expected vec3 array for "+name);
            glUniform3fv(location,count,values);
        }
        Gl("Uploading shader inputs");
    }
    static double Verify(JsonElement test,double tolerance) {
        var buffers=new List<int>();
        var enabled=new List<int>();
        bool linkOnly=test.TryGetProperty("fragment",out var fragment);
        var expected=linkOnly?Array.Empty<float>():Floats(test.GetProperty("expected"));
        if (!linkOnly&&(expected.Length==0||expected.Length%12!=0)) throw new Exception("Need 12 expected values per vertex.");
        int count=expected.Length/12;
        int program=glCreateProgram();
        try {
            Attach(program,VERTEX,test.GetProperty("vertex").GetString());
            Attach(program,FRAGMENT,linkOnly?fragment.GetString():"#version 300 es\nprecision highp float; out vec4 f; void main(){f=vec4(1.0);}");
            if (!linkOnly) glTransformFeedbackVaryings(program,Outputs.Length,Outputs,0x8C8C);
            glLinkProgram(program);
            glGetProgramiv(program,0x8B82,out int ok);
            if (ok==0) {
                var log=new StringBuilder(8192);
                glGetProgramInfoLog(program,log.Capacity,out _,log);
                throw new Exception("Shader link failed. "+log);
            }
            if (linkOnly) {
                Gl("Linking material shaders");
                Console.WriteLine($"{test.GetProperty("name").GetString()}   linked");
                return 0;
            }
            glUseProgram(program);
            Inputs(program,test,count,buffers,enabled);
            // NaNs ensure that a missed draw cannot pass a zero-valued test.
            var actual=new float[expected.Length];
            Array.Fill(actual,float.NaN);
            int id=Buffer(FEEDBACK,actual,buffers);
            glBindBufferBase(FEEDBACK,0,id);
            glEnable(DISCARD);
            glBeginTransformFeedback(0); // GL_POINTS, one vertex per pose
            glDrawArrays(0,0,count);
            glEndTransformFeedback();
            glDisable(DISCARD);
            Gl("Capturing joint transforms");
            var ptr=glMapBufferRange(FEEDBACK,IntPtr.Zero,(IntPtr)checked(actual.Length*4),1);
            Gl("Mapping feedback buffer");
            if (ptr==IntPtr.Zero) throw new Exception("No feedback data.");
            Marshal.Copy(ptr,actual,0,actual.Length);
            if (glUnmapBuffer(FEEDBACK)==0) throw new Exception("Invalid feedback buffer.");
            double max=0;
            int worst=0;
            for (int i=0;i<actual.Length;i++) {
                if (!float.IsFinite(actual[i])) throw new Exception("Nonfinite result at float "+i);
                double error=Math.Abs((double)actual[i]-expected[i]);
                if (error>max) {max=error;worst=i;}
            }
            if (max>tolerance) throw new Exception($"Vertex {worst/12}, output {Outputs[worst%12/3]}, component {worst%3} expected {expected[worst]}, received {actual[worst]}, max error {max:G6}.");
            Console.WriteLine($"{test.GetProperty("name").GetString()}   {count} transforms   max error {max:G6}");
            return max;
        } finally {
            foreach (int i in enabled) glDisableVertexAttribArray(i);
            glBindBufferBase(FEEDBACK,0,0);
            glBindBuffer(ARRAY,0);
            foreach (int buffer in buffers) {int id=buffer;glDeleteBuffers(1,ref id);}
            glUseProgram(0);
            glDeleteProgram(program);
        }
    }
    public static void Run(string json,bool warp,double tolerance) {
        if (!double.IsFinite(tolerance)||tolerance<0) throw new Exception("Tolerance must be finite and nonnegative.");
        using var data=JsonDocument.Parse(json);
        int count=data.RootElement.GetArrayLength();
        if (count==0) throw new Exception("No test cases supplied.");
        // Ask ANGLE for Vulkan SwiftShader or D3D11 WARP explicitly so
        // this check never needs a native game window or physical GPU.
        int[] backend={0x3203,warp?0x3208:0x3450,0x3209,warp?0x320B:0x3487,EGL_NONE};
        var display=eglGetPlatformDisplayEXT(0x3202,IntPtr.Zero,backend);
        Egl(display!=IntPtr.Zero,"Selecting ANGLE");
        Egl(eglInitialize(display,out _,out _)!=0,"Initializing ANGLE");
        IntPtr context=IntPtr.Zero,surface=IntPtr.Zero;
        try {
            Egl(eglChooseConfig(display,new[]{0x3033,1,0x3040,0x40,EGL_NONE},out var config,1,out int n)!=0&&n>0,"Selecting an ES3 pbuffer");
            context=eglCreateContext(display,config,IntPtr.Zero,new[]{0x3098,3,EGL_NONE});
            Egl(context!=IntPtr.Zero,"Creating an ES3 context");
            surface=eglCreatePbufferSurface(display,config,new[]{0x3057,1,0x3056,1,EGL_NONE});
            Egl(surface!=IntPtr.Zero,"Creating a 1x1 pbuffer");
            Egl(eglMakeCurrent(display,surface,surface,context)!=0,"Making the pbuffer current");
            Console.WriteLine(Marshal.PtrToStringAnsi(glGetString(0x1F01)));
            double worst=0;
            int poses=0;
            foreach (JsonElement test in data.RootElement.EnumerateArray()) {
                if (!test.TryGetProperty("fragment",out _)) poses++;
                try { worst=Math.Max(worst,Verify(test,tolerance)); }
                catch (Exception e) { throw new Exception(test.GetProperty("name").GetString()+" failed. "+e.Message,e); }
            }
            Console.WriteLine($"{count} cases passed."+(poses>0?$" Maximum absolute error {worst:G6}. Tolerance {tolerance}.":""));
        } finally {
            eglMakeCurrent(display,IntPtr.Zero,IntPtr.Zero,IntPtr.Zero);
            if (surface!=IntPtr.Zero) eglDestroySurface(display,surface);
            if (context!=IntPtr.Zero) eglDestroyContext(display,context);
            eglTerminate(display);
        }
    }
}
}

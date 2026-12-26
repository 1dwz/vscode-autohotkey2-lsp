#Requires AutoHotkey v2.0
#Include C:\ProgramData\Autohotkey\Function\http.ahk

; 1) __Get 动态类：任何成员都合法
class Dyn1 {
	__Get(name, params) => "dyn"
}
v1 := Dyn1()
MsgBox(v1.Anything)

; 2) 联合类型里有说不清的类型：不报
class A1 {
	X := 1
}
GetAny() => ""
v2 := A1()
if Random(0, 1)
	v2 := GetAny()
MsgBox(v2.Whatever)

; 3) 后缀问号：容忍缺失
class B1 {
	Y := 1
}
v3 := B1()
MsgBox(v3.Y?)

; 4) 先赋值创建属性，再读
class K1 {
}
v4 := K1()
v4.NewProp := 2
MsgBox(v4.NewProp)

; 5) 继承成员
class Base1 {
	BaseProp := 1
}
class Sub1 extends Base1 {
	SubProp := 2
}
v5 := Sub1()
MsgBox(v5.BaseProp)
MsgBox(v5.SubProp)

; 6) 类方法内的 this / super
class P1 {
	M() => 1
}
class E1 extends P1 {
	V := 1
	Get() => this.V
	Str() => super.M()
}
v6 := E1()
MsgBox(v6.Get())
MsgBox(v6.Str())

; 7) 内建类型不报
arr := [1, 2, 3]
MsgBox(arr.Length)
map1 := Map()
MsgBox(map1.Count)
obj1 := {a: 1}
MsgBox(obj1.a)

; 8) http.ahk 正常用法晒一遍
r := http.Get("https://example.com")
MsgBox(r.Body)
MsgBox(r.Ok)
MsgBox(r.Status)
MsgBox(r.Error)
MsgBox(r.Headers.Has("Content-Type"))

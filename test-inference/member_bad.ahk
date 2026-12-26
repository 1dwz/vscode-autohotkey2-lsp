#Requires AutoHotkey v2.0
#Include C:\ProgramData\Autohotkey\Function\http.ahk

class Foo {
	Bar := 1
	static SBar := 2
	Baz() => 1
}

f := Foo()
MsgBox(f.NoSuchProp)
MsgBox(f.NoSuchMethod())
MsgBox(f.Bar)
MsgBox(f.Baz())
MsgBox(Foo.SNoSuch)
r := http.Get("https://example.com")
MsgBox(r.NoSuchBody)
MsgBox(r.Body)
MsgBox(r.Ok)

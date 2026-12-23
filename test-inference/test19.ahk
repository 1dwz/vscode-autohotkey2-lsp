#Requires AutoHotkey v2.0
class D {
    stdout := "x"
    __New() {
    }
    Val() {
        return this.stdout
    }
}
class C {
    static Direct() {
        return D()
    }
    static Local() {
        o := D()
        return o
    }
    static VarReturn() {
        o := D()
        o.stdout := "y"
        return o
    }
    InstDirect() {
        return D()
    }
}
h0 := D()
p0 := h0.st

h1 := C.Direct()
p1 := h1.st

h2 := C.Local()
p2 := h2.st

h3 := C.VarReturn()
p3 := h3.st

o1 := C()
h4 := o1.InstDirect()
p4 := h4.st

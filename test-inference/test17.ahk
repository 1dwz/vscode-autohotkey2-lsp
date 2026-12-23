#Requires AutoHotkey v2.0
class D {
    __New() {
    }
    Val() {
        return {stdout: "a"}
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
    static LocalCall() {
        o := D()
        v := o.Val()
        return v
    }
    LocalInst() {
        o := D()
        return o
    }
}
TopLocal() {
    o := D()
    return o
}
d0 := D()
z0 := d0.Val().st
z1 := C.Direct().Val().st
z2 := C.Local().Val().st
z3 := C.LocalCall().st
z4 := C().LocalInst().Val().st
z5 := TopLocal().Val().st

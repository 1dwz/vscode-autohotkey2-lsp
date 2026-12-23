#Requires AutoHotkey v2.0
class C {
    static S() {
        return {stdout: "a"}
    }
    static T() {
        return "hello"
    }
    I() {
        return {stdout: "b"}
    }
}
x := C.S()
z1 := x.st
y := C.T()
z2 := y.st
o := C()
z3 := o.I().st
z4 := C.I(o).st

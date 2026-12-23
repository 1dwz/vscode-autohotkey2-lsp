#Requires AutoHotkey v2.0
class S {
    __New() {
    }
    result := ""
    Set() {
        this.result := {stdout: "a", stderr: "b"}
    }
    W1() {
        return this.result
    }
    W2() {
        if true
            return this.result
        return this.result
    }
    W3() {
        if true
            return this.result
        if true
            return this.result
        return this.result
    }
}
obj := S()
obj.Set()
a1 := obj.W1().st
a2 := obj.W2().st
a3 := obj.W3().st

lit1() {
    return {stdout: "a"}
}
lit2() {
    return {stderr: "b"}
}
mixed(flag) {
    if flag
        return lit1()
    return lit2()
}
m := mixed(1)
a4 := m.st

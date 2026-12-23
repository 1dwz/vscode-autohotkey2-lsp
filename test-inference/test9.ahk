#Requires AutoHotkey v2.0
/** @returns {Object} */
f() {
    return {stdout: "a", stderr: "b"}
}
r := f()
rr := r.st

class Box {
    result := ""
    Set() {
        this.result := {stdout: "a"}
    }
}
b := Box()
b.Set()
bb := b.result.st

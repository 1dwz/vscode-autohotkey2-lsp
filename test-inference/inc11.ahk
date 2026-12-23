#Requires AutoHotkey v2.0
Lit() {
    return {stdout: "a"}
}
class Box {
    result := ""
    Set() {
        this.result := {stdout: "x"}
    }
    Get() {
        return this.result
    }
}

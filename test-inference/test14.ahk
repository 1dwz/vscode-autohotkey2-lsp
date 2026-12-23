#Requires AutoHotkey v2.0
lit1() {
    return {stdout: "a"}
}
onlyobj() {
    return lit1()
}
v1 := onlyobj()
p1 := v1.st

inlinemix(flag) {
    if flag
        return {stdout: "a"}
    return ""
}
v2 := inlinemix(1)
p2 := v2.st

strthenobj(flag) {
    if flag
        return ""
    return lit1()
}
v3 := strthenobj(1)
p3 := v3.st

objthenobj(flag) {
    if flag
        return lit1()
    return {stderr: "b"}
}
v4 := objthenobj(1)
p4 := v4.st

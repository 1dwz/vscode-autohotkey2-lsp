#Requires AutoHotkey v2.0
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
mixed2(flag) {
    if flag
        return lit1()
    return ""
}

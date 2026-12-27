import ael
import ael.impl
import ael.ref

ael.Component("distribution") {
    title = "Marketplace distribution"
    statement = "Generate matching manifests for both clients and install through their native commands. Check both marketplace sources before changing either client."
}
impl.Bind(ref.component("distribution")) {
    owns = [impl.glob("scripts/**")]
}

ael.Component("plugins") {
    title = "Installed plugins"
    statement = "Each plugin runs from its own cache directory without the checkout or installer. AEL excludes docs directories, so plugins/docs has no indexed source."
    forbids = [ael.Forbid(ref.component("distribution")) { reason = "Plugin caches exclude repository scripts." }]
}
impl.Bind(ref.component("plugins")) {
    owns = [impl.glob("plugins/**")]
}

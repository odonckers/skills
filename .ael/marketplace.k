import ael
import ael.impl
import ael.ref

ael.Component("distribution") {
    title = "Marketplace distribution"
    statement = "Generate matching manifests for all supported harnesses and install through their native plugin commands or the ostack CLI."
}
impl.Bind(ref.component("distribution")) {
    owns = [impl.glob("scripts/**"), impl.glob("cli/**")]
}

ael.Component("plugins") {
    title = "Installed plugins"
    statement = "Each plugin runs from its own cache directory without the checkout or installer."
    forbids = [ael.Forbid(ref.component("distribution")) { reason = "Plugin caches exclude repository scripts and CLI." }]
}
impl.Bind(ref.component("plugins")) {
    owns = [impl.glob("plugins/**")]
}

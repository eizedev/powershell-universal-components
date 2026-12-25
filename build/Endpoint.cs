// PSU's Endpoint type, and the one New-UDElement returns, for code that runs outside PSU: the Pester tests and the docs site build.
// A module turns an event script block into an Endpoint and registers it; Register records the id.
public class Endpoint {
    public System.Management.Automation.ScriptBlock ScriptBlock;
    public string RegisteredId;
    public Endpoint(System.Management.Automation.ScriptBlock scriptBlock) { ScriptBlock = scriptBlock; }
    public object[] ArgumentList;
    public string GetScriptBlock() { return ScriptBlock == null ? null : ScriptBlock.ToString(); }
    public void Register(string id, object cmdlet) { RegisteredId = id; }
}

namespace UniversalDashboard.Models.Basics {
    public class Element {
        public string Tag;
        public string Type = "element";
    }
}

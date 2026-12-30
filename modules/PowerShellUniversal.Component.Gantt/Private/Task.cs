namespace UDGantt
{
    /// <summary>
    /// A task as the browser gets it. A type of its own and not a PSCustomObject: PowerShell Universal empties
    /// PSCustomObjects that a script such as -LoadTasks returns one by one, and sends an object of a class whole.
    /// The names are those of the browser. A value that can be missing is an object, since PowerShell turns
    /// $null into "" for a string.
    /// </summary>
    public class Task_SUFFIX : System.ICloneable
    {
        /// <summary>For PSObject.Copy(), which hands on the same object of a class without it.</summary>
        public object Clone() { return MemberwiseClone(); }

        public string id { get; set; }
        public string title { get; set; }
        public object start { get; set; }
        public object end { get; set; }
        public object parent { get; set; }
        public object progress { get; set; }
        public object type { get; set; }
        public object kind { get; set; }
        public string[] dependsOn { get; set; }
        public bool hasChildren { get; set; }
        public object fields { get; set; }
        public object[] details { get; set; }
    }
}

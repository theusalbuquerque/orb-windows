using OrbMusic.Windows.Services;
void Require(bool value, string message) { if (!value) throw new Exception(message); }
var versions = new[] {
    "v0.1.0-alpha9", "0.1.0-alpha10", "v0.1.0-Alpha.11.Kinetic",
    "0.1.0-Alpha.12.Lumina", "0.1.0-Alpha.26.Zenith", "0.1.0-Alpha.27.Aurora",
    "0.1.0-Beta.1.Aurora", "0.1.0-RC.1.Aurora", "0.1.0", "0.2.0-Alpha.1.Aurora"
};
for (int i=0;i<versions.Length;i++) {
    Require(OrbUpdateService.ParseVersion(versions[i]) != null, versions[i]);
    for (int j=i+1;j<versions.Length;j++) {
        Require(OrbUpdateService.CompareVersions(versions[i], versions[j]) < 0, versions[i]+" < "+versions[j]);
        Require(OrbUpdateService.CompareVersions(versions[j], versions[i]) > 0, versions[j]+" > "+versions[i]);
    }
}
Require(OrbUpdateService.CompareVersions("0.1.0-alpha11","0.1.0-Alpha.11.Kinetic")==0,"Legacy equivalence");
Require(OrbUpdateService.CompareVersions("0.1.0-Alpha.11.Kinetic","0.1.0-Alpha.11.Kairo")==0,"Codename ignored");
foreach (var invalid in new[]{"0.1.0-Alpha.0.Aurora","0.1.0-Alpha.11","0.1.0-Alpha.11.2","0.1.0-Alpha.11.K/../x","0.1.0-Alpha.9999999999999.Kinetic","999999999999.1.0","0.1.0-alpha0"})
    Require(OrbUpdateService.ParseVersion(invalid)==null,"Reject: "+invalid);
Console.WriteLine("OK: legacy and named versions, phase precedence, wraparound, malformed and overflowing versions.");

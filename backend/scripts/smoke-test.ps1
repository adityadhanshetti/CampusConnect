# End-to-end API smoke test. Real sign in happens in Clerk, so this test uses a local stand-in that mints tokens
# signed with its own key. Start these first (each in its own terminal), with a throwaway database:
#   node backend/scripts/fake-clerk.mjs serve
#   $env:CLERK_JWKS_URL="http://localhost:9099/jwks"; $env:CLERK_ISSUER="https://fake-clerk.test"
#   $env:ADMIN_EMAIL="admin@campusconnect.local"; $env:SEED_DEMO_DATA="true"; $env:MONGODB_URI="mongodb://localhost:27017/campusconnect_test"; mvn spring-boot:run
# then run:
#   powershell -ExecutionPolicy Bypass -File backend\scripts\smoke-test.ps1
param(
    [string]$Base = "http://localhost:8080",
    [string]$AdminEmail = "admin@campusconnect.local"
)
$here = Split-Path -Parent $MyInvocation.MyCommand.Path

$script:pass = 0
$script:fail = 0

function Call($method, $path, $body = $null, $token = $null) {
    # Allow the short form: Call GET "/path" $token
    if ($body -is [string] -and -not $token) { $token = $body; $body = $null }
    $headers = @{}
    if ($token) { $headers["Authorization"] = "Bearer $token" }
    $args = @{ Method = $method; Uri = "$Base$path"; Headers = $headers; ContentType = "application/json"; UseBasicParsing = $true }
    if ($body -ne $null) { $args.Body = ($body | ConvertTo-Json -Depth 10) }
    try {
        $r = Invoke-WebRequest @args
        $json = if ($r.Content) { $r.Content | ConvertFrom-Json } else { $null }
        return @{ Status = [int]$r.StatusCode; Body = $json }
    } catch {
        $resp = $_.Exception.Response
        $status = 0; $json = $null
        if ($resp) {
            $status = [int]$resp.StatusCode
            try {
                $reader = New-Object System.IO.StreamReader($resp.GetResponseStream())
                $text = $reader.ReadToEnd()
                if ($text) { $json = $text | ConvertFrom-Json }
            } catch {}
        }
        return @{ Status = $status; Body = $json }
    }
}

function Check($name, $condition) {
    if ($condition) { $script:pass++; Write-Host "  PASS  $name" -ForegroundColor Green }
    else { $script:fail++; Write-Host "  FAIL  $name" -ForegroundColor Red }
}

# Signs in as an email address. The demo students (aarav@northfield.example.edu and so on) are linked by email on first sight.
function Login($email, $name = $null) {
    if (-not $name) { $name = ($email.Split("@")[0]) }
    return (& node "$here/fake-clerk.mjs" mint $email $name)
}

Write-Host "`n== Auth ==" -ForegroundColor Cyan
$stamp = Get-Date -Format "HHmmss"
$email = "smoke$stamp@testcollege.edu"
Check "no token gives 401" ((Call GET "/api/students/me").Status -eq 401)
Check "garbage token gives 401" ((Call GET "/api/students/me" $null "not.a.token").Status -eq 401)
$me = Login $email "Smoke Tester"
$acct = Call GET "/api/account/me" $null $me
Check "first sight of a Clerk user creates the account" ($acct.Status -eq 200 -and $acct.Body.data.email -eq $email -and $acct.Body.data.role -eq "STUDENT")
Check "new student is not onboarded yet" ($acct.Body.data.onboarded -eq $false)
$onb = Call PUT "/api/students/me" @{ college = "Test College"; department = "Computer Science"; academicYear = "2nd Year"; rollNumber = "SM$stamp" } $me
Check "onboarding saves college details" ($onb.Status -eq 200)
Check "student is onboarded afterwards" ((Call GET "/api/account/me" $null $me).Body.data.onboarded -eq $true)
$other = Login "smoke2$stamp@testcollege.edu" "Second Tester"
Call GET "/api/account/me" $null $other | Out-Null
$clash = Call PUT "/api/students/me" @{ college = "Test College"; department = "CS"; academicYear = "2nd Year"; rollNumber = "SM$stamp" } $other
Check "same college and roll number rejected (409)" ($clash.Status -eq 409)
$demo = Call GET "/api/account/me" $null (Login "aarav@northfield.example.edu" "Aarav Mehta")
Check "seeded student links by email and is onboarded" ($demo.Status -eq 200 -and $demo.Body.data.onboarded -eq $true)
$me2 = $acct.Body.data.id

Write-Host "`n== Profile ==" -ForegroundColor Cyan
$upd = Call PUT "/api/students/me" @{ bio = "Second year student who wants to build a recommendation project with real users."; skills = @("Python", "Pandas", "Machine Learning"); interests = @("Machine Learning", "Data Science"); technologies = @("Jupyter"); experienceLevel = "BEGINNER"; availability = "AVAILABLE"; github = "https://github.com/smoke-tester"; achievements = @("Dean's list") } $me
Check "profile update" ($upd.Status -eq 200 -and $upd.Body.data.profileCompletion -gt 40)
$xss = Call PUT "/api/students/me" @{ bio = "<script>alert(1)</script>Hello there from the smoke test"; github = "javascript:alert(1)" } $me
Check "script tags and javascript: links are stripped" ($xss.Body.data.card.bio -notmatch "script" -and -not $xss.Body.data.github)
$search = Call GET "/api/students/search?skills=React" $me
Check "student search by skill" ($search.Status -eq 200 -and $search.Body.data.items.Count -ge 2)

Write-Host "`n== Help requests and recommendations ==" -ForegroundColor Cyan
$hr = Call POST "/api/help-requests" @{ title = "Need help wiring React to Spring Boot"; description = "I built a Spring Boot API with MongoDB and need guidance connecting a React front end with JWT login."; category = "Web Development"; requiredSkills = @("React", "Java", "Spring Boot", "MongoDB"); difficulty = "INTERMEDIATE"; assistanceType = "PROJECT_DEVELOPMENT"; collaborationType = "INDIVIDUAL"; collaboratorsNeeded = 1; links = @("https://github.com/example/repo") } $me
Check "create help request" ($hr.Status -eq 201)
$hrId = $hr.Body.data.id
$rec = Call GET "/api/students/recommendations?helpRequestId=$hrId" $me
Check "recommendations calculated for the post" ($rec.Status -eq 200 -and $rec.Body.data.Count -ge 1)
$top = $rec.Body.data[0]
Write-Host ("        top match: {0} {1}% skills: {2}" -f $top.student.fullName, $top.score, ($top.matchingSkills -join ", "))
Check "top match really has the skills (Aarav)" ($top.student.fullName -eq "Aarav Mehta" -and $top.matchingSkills.Count -eq 4)
$list = Call GET "/api/help-requests?q=react&sort=relevance" $me
Check "search and filter help requests" ($list.Status -eq 200 -and $list.Body.data.items.Count -ge 1)
$filtered = Call GET "/api/help-requests?category=Internet%20of%20Things&skills=IoT" $me
Check "filter by category and skill" ($filtered.Body.data.items.Count -eq 1)
$mine = Call GET "/api/help-requests?mine=true" $me
Check "list my own requests" ($mine.Body.data.items.Count -ge 1)
$save = Call POST "/api/help-requests/$($list.Body.data.items[0].id)/save" $null $me
Check "bookmark toggles on" ($save.Body.data.saved -eq $true)
$savedList = Call GET "/api/help-requests?saved=true" $me
Check "saved filter returns the bookmark" ($savedList.Body.data.items.Count -eq 1)

Write-Host "`n== Collaboration requests and workspace ==" -ForegroundColor Cyan
$aaravToken = Login "aarav@northfield.example.edu"
Check "demo student can sign in" ([bool]$aaravToken)
$aaravCard = $top.student.id
$send = Call POST "/api/collaboration-requests" @{ receiverId = $aaravCard; helpRequestId = $hrId; message = "Hi Aarav, your React and Spring Boot background looks perfect for this."; skills = @("React") } $me
Check "owner can invite a recommended student" ($send.Status -eq 201 -and $send.Body.data.direction -eq "INVITE")
$dupReq = Call POST "/api/collaboration-requests" @{ receiverId = $aaravCard; helpRequestId = $hrId; message = "Sending the very same request again to test duplicates." } $me
Check "duplicate request blocked (409)" ($dupReq.Status -eq 409)
$self = Call POST "/api/collaboration-requests" @{ receiverId = $me2; message = "Requesting myself is not allowed here." } $me
Check "request to yourself blocked (400)" ($self.Status -eq 400)
$notif = Call GET "/api/notifications" $aaravToken
Check "receiver got a notification" ($notif.Body.data.unreadCount -ge 1)
$reqId = $send.Body.data.id
$wrongAccept = Call PUT "/api/collaboration-requests/$reqId/accept" $null $me
Check "sender cannot accept their own request (403)" ($wrongAccept.Status -eq 403)
$accept = Call PUT "/api/collaboration-requests/$reqId/accept" $null $aaravToken
Check "receiver accepts and a workspace is created" ($accept.Status -eq 200 -and $accept.Body.data.collaborationId)
$cid = $accept.Body.data.collaborationId
$again = Call PUT "/api/collaboration-requests/$reqId/accept" $null $aaravToken
Check "second accept blocked (409)" ($again.Status -eq 409)
$other = Login "sana@northfield.example.edu"
$deny = Call GET "/api/collaborations/$cid" $null $other
Check "non-member cannot open the workspace (403)" ($deny.Status -eq 403)
$ws = Call GET "/api/collaborations/$cid" $null $me
Check "member can open the workspace" ($ws.Status -eq 200 -and $ws.Body.data.members.Count -eq 2)
$task = Call POST "/api/collaborations/$cid/tasks" @{ title = "Set up the JWT login endpoint"; description = "Return a token on login"; assigneeId = $aaravCard; deadline = (Get-Date).AddDays(5).ToString("yyyy-MM-dd") } $me
Check "create and assign task" ($task.Status -eq 201)
$badAssign = Call POST "/api/collaborations/$cid/tasks" @{ title = "Outsider task"; assigneeId = $me2.Replace($me2[0], 'f') } $me
Check "assigning to a non-member rejected (400)" ($badAssign.Status -eq 400)
$done = Call PUT "/api/tasks/$($task.Body.data.id)" @{ status = "COMPLETED" } $aaravToken
Check "assignee completes the task" ($done.Body.data.status -eq "COMPLETED")
$ms = Call POST "/api/collaborations/$cid/milestones" @{ title = "Login works end to end"; dueDate = (Get-Date).AddDays(7).ToString("yyyy-MM-dd") } $me
Check "add milestone" ($ms.Status -eq 201)
$res = Call POST "/api/collaborations/$cid/resources" @{ type = "GITHUB"; title = "Project repository"; url = "https://github.com/example/repo" } $aaravToken
Check "share GitHub repository" ($res.Status -eq 201 -and $res.Body.data.repoUrl)
$badRes = Call POST "/api/collaborations/$cid/resources" @{ type = "LINK"; title = "Bad link"; url = "javascript:alert(1)" } $me
Check "unsafe link rejected (400)" ($badRes.Status -eq 400)
$msg = Call POST "/api/collaborations/$cid/messages" @{ content = "Pushed the login controller, can you review it?" } $aaravToken
Check "send chat message (REST fallback)" ($msg.Status -eq 201)
1..5 | ForEach-Object { Call POST "/api/collaborations/$cid/messages" @{ content = "Message number $_" } $me | Out-Null }
$hist = Call GET "/api/collaborations/$cid/messages?page=0&size=40" $null $me
Check "message history in order" ($hist.Body.data.items.Count -eq 6 -and $hist.Body.data.items[0].content -like "Pushed*")
$deniedChat = Call GET "/api/collaborations/$cid/messages" $null $other
Check "non-member cannot read chat (403)" ($deniedChat.Status -eq 403)
$fbEarly = Call POST "/api/feedback" @{ collaborationId = $cid; revieweeId = $aaravCard; overall = 5; technical = 5; communication = 5; teamwork = 5; review = "Great" } $me
Check "feedback before completion blocked (400)" ($fbEarly.Status -eq 400)
$noOwner = Call PUT "/api/collaborations/$cid/complete" $null $aaravToken
Check "only the owner can complete (403)" ($noOwner.Status -eq 403)
$complete = Call PUT "/api/collaborations/$cid/complete" $null $me
Check "owner completes the collaboration" ($complete.Body.data.status -eq "COMPLETED" -and $complete.Body.data.progress -eq 100)
$ro = Call POST "/api/collaborations/$cid/tasks" @{ title = "Too late" } $me
Check "completed workspace is read only (400)" ($ro.Status -eq 400)
$fb = Call POST "/api/feedback" @{ collaborationId = $cid; revieweeId = $aaravCard; overall = 5; technical = 5; communication = 4; teamwork = 5; review = "Fast, clear and kind. Made the integration easy." } $me
Check "member submits feedback" ($fb.Status -eq 201)
$fbDup = Call POST "/api/feedback" @{ collaborationId = $cid; revieweeId = $aaravCard; overall = 1; technical = 1; communication = 1; teamwork = 1; review = "Duplicate" } $me
Check "duplicate feedback blocked (409)" ($fbDup.Status -eq 409)
$fbSelf = Call POST "/api/feedback" @{ collaborationId = $cid; revieweeId = $me2; overall = 5; technical = 5; communication = 5; teamwork = 5 } $me
Check "self feedback blocked (400)" ($fbSelf.Status -eq 400)
$fbOutsider = Call POST "/api/feedback" @{ collaborationId = $cid; revieweeId = $aaravCard; overall = 5; technical = 5; communication = 5; teamwork = 5 } $other
Check "outsider feedback blocked (403)" ($fbOutsider.Status -eq 403)
$rep = Call GET "/api/students/$aaravCard/feedback" $null $me
Check "reputation updated from real feedback" ($rep.Body.data.ratingCount -ge 1 -and $rep.Body.data.completedCollaborations -ge 1)

Write-Host "`n== Reject, cancel and groups ==" -ForegroundColor Cyan
$dianaId = (Call GET "/api/students/search?q=Diya" $me).Body.data.items[0].id
$hr2 = (Call POST "/api/help-requests" @{ title = "Group project: campus map app"; description = "We want to build a small campus navigation app and need two more people to join."; category = "Web Development"; requiredSkills = @("React", "JavaScript"); difficulty = "BEGINNER"; assistanceType = "TEAM_FORMATION"; collaborationType = "GROUP"; collaboratorsNeeded = 2 } $me).Body.data
$kabirToken = Login "kabir@northfield.example.edu"
$r1 = Call POST "/api/collaboration-requests" @{ receiverId = $me2; helpRequestId = $hr2.id; message = "I can build the React map screens for this." } $kabirToken
Check "student offers help on a post" ($r1.Status -eq 201 -and $r1.Body.data.direction -eq "OFFER")
$cancel = Call PUT "/api/collaboration-requests/$($r1.Body.data.id)/cancel" $null $kabirToken
Check "sender cancels a pending request" ($cancel.Body.data.status -eq "CANCELLED")
$r1b = Call POST "/api/collaboration-requests" @{ receiverId = $me2; helpRequestId = $hr2.id; message = "Trying again after cancelling, I can still help." } $kabirToken
Check "can re-send after cancelling" ($r1b.Status -eq 201)
$rej = Call PUT "/api/collaboration-requests/$($r1b.Body.data.id)/reject" $null $me
Check "receiver rejects" ($rej.Body.data.status -eq "REJECTED")
$r2 = Call POST "/api/collaboration-requests" @{ receiverId = $me2; helpRequestId = $hr2.id; message = "Third time lucky, I would love to join the map app." } $kabirToken
$a2 = Call PUT "/api/collaboration-requests/$($r2.Body.data.id)/accept" $null $me
$groupId = $a2.Body.data.collaborationId
$meepToken = Login "meera@northfield.example.edu"
$r3 = Call POST "/api/collaboration-requests" @{ receiverId = $me2; helpRequestId = $hr2.id; message = "I can design the map screens for the group project." } $meepToken
$a3 = Call PUT "/api/collaboration-requests/$($r3.Body.data.id)/accept" $null $me
Check "second helper joins the same group workspace" ($a3.Body.data.collaborationId -eq $groupId)
$groupWs = Call GET "/api/collaborations/$groupId" $null $me
Check "group workspace has 3 members" ($groupWs.Body.data.members.Count -eq 3)
$rohanToken = Login "rohan@northfield.example.edu"
$r4 = Call POST "/api/collaboration-requests" @{ receiverId = $me2; helpRequestId = $hr2.id; message = "I would also like to help with the group project." } $rohanToken
Check "a third helper is refused once the group of 2 helpers is full (400)" ($r4.Status -eq 400)

Write-Host "`n== Community, teams, mentorship ==" -ForegroundColor Cyan
$d = Call POST "/api/discussions" @{ title = "Best way to learn Spring Security?"; content = "I keep getting lost in filters and chains. What helped you understand it?"; category = "Programming"; tags = @("Spring") } $me
Check "create discussion" ($d.Status -eq 201)
$badCat = Call POST "/api/discussions" @{ title = "Wrong category here"; content = "This one uses a category that does not exist."; category = "Nope" } $me
Check "unknown discussion category rejected (400)" ($badCat.Status -eq 400)
$like1 = Call POST "/api/discussions/$($d.Body.data.id)/like" $null $aaravToken
$like2 = Call POST "/api/discussions/$($d.Body.data.id)/like" $null $aaravToken
Check "like then unlike (counted once per student)" ($like1.Body.data.likeCount -eq 1 -and $like2.Body.data.likeCount -eq 0)
$c1 = Call POST "/api/discussions/$($d.Body.data.id)/comments" @{ content = "Read the architecture chapter first." } $aaravToken
$c2 = Call POST "/api/discussions/$($d.Body.data.id)/comments" @{ content = "Thanks, that helps."; parentId = $c1.Body.data.id } $me
Check "comment and reply" ($c1.Status -eq 201 -and $c2.Body.data.parentId -eq $c1.Body.data.id)
$dl = Call GET "/api/discussions?category=Programming&q=security" $me
Check "search discussions" ($dl.Body.data.items.Count -ge 1 -and $dl.Body.data.items[0].commentCount -eq 2)
$delOther = Call DELETE "/api/discussions/$($d.Body.data.id)" $null $aaravToken
Check "cannot delete someone else's discussion (403)" ($delOther.Status -eq 403)

$team = Call POST "/api/teams" @{ projectName = "Smart Attendance System"; description = "Face-free QR based attendance with a React dashboard for faculty."; eventName = "Campus Hack"; roles = @(@{ title = "React Developer"; skills = @("React"); count = 1 }, @{ title = "Backend Developer"; skills = @("Java"); count = 1 }) } $me
Check "post a team requirement" ($team.Status -eq 201 -and $team.Body.data.teamSize -eq 3)
$apply = Call POST "/api/teams/$($team.Body.data.id)/apply" @{ roleTitle = "React Developer"; message = "I know React well and can ship the dashboard." } $kabirToken
Check "apply to join" ($apply.Status -eq 201)
$apply2 = Call POST "/api/teams/$($team.Body.data.id)/apply" @{ roleTitle = "React Developer"; message = "Applying again to see what happens." } $kabirToken
Check "duplicate application blocked (409)" ($apply2.Status -eq 409)
$selfApply = Call POST "/api/teams/$($team.Body.data.id)/apply" @{ roleTitle = "React Developer"; message = "The leader applying to their own team." } $me
Check "leader cannot apply to own team (400)" ($selfApply.Status -eq 400)
$notLeader = Call PUT "/api/team-applications/$($apply.Body.data.id)/accept" $null $aaravToken
Check "only the leader can accept (403)" ($notLeader.Status -eq 403)
$accT = Call PUT "/api/team-applications/$($apply.Body.data.id)/accept" $null $me
Check "leader accepts, member added" ($accT.Body.data.status -eq "ACCEPTED")
$teamNow = Call GET "/api/teams/$($team.Body.data.id)" $null $me
Check "team shows the member and filled role" ($teamNow.Body.data.members.Count -eq 2 -and $teamNow.Body.data.roles[0].filled -eq 1)

$mentors = Call GET "/api/mentorship/mentors" $null $me
Check "list mentors" ($mentors.Body.data.items.Count -ge 2)
$mid = $mentors.Body.data.items[0].id
$mr = Call POST "/api/mentorship/requests" @{ mentorId = $mid; topic = "Getting started with ML"; message = "I would like to learn how to approach my first model." } $me
Check "request mentorship" ($mr.Status -eq 201)
$mrDup = Call POST "/api/mentorship/requests" @{ mentorId = $mid; topic = "Again"; message = "Sending the same request twice by mistake." } $me
Check "duplicate mentorship request blocked (409)" ($mrDup.Status -eq 409)
$notMentor = Call POST "/api/mentorship/requests" @{ mentorId = $aaravCard; topic = "Anything"; message = "Aarav has not signed up as a mentor." } $me
Check "non-mentor cannot be requested (400)" ($notMentor.Status -eq 400)

Write-Host "`n== Notifications ==" -ForegroundColor Cyan
$n = Call GET "/api/notifications" $me
Check "notifications listed with unread count" ($n.Body.data.items.Count -ge 3 -and $n.Body.data.unreadCount -ge 3)
Call PUT "/api/notifications/read-all" $null $me | Out-Null
$n2 = Call GET "/api/notifications/unread-count" $me
Check "mark all read clears the badge" ($n2.Body.data.count -eq 0)

Write-Host "`n== Dashboard and public ==" -ForegroundColor Cyan
$dash = Call GET "/api/dashboard" $me
Check "student dashboard" ($dash.Status -eq 200 -and $dash.Body.data.profileCompletion -gt 0)
$pub = Call GET "/api/public/stats"
Check "public stats without login" ($pub.Status -eq 200 -and $pub.Body.data.students -ge 8)
$skills = Call GET "/api/skills"
Check "skill categories are public" ($skills.Body.data.Count -ge 28)

Write-Host "`n== Admin ==" -ForegroundColor Cyan
$adminToken = Login $AdminEmail "Admin"
Check "admin email becomes an administrator" ((Call GET "/api/account/me" $null $adminToken).Body.data.role -eq "ADMIN")
Check "student blocked from admin API (403)" ((Call GET "/api/admin/dashboard" $null $me).Status -eq 403)
Check "anonymous blocked from admin API (401)" ((Call GET "/api/admin/dashboard").Status -eq 401)
$ad = Call GET "/api/admin/dashboard" $null $adminToken
Check "admin dashboard stats" ($ad.Body.data.totals.students -ge 9 -and $ad.Body.data.signupsByDay.Count -eq 14)
$as = Call GET "/api/admin/students?q=smoke" $null $adminToken
Check "admin lists students" ($as.Body.data.items.Count -ge 1)
$newSkill = Call POST "/api/admin/skills" @{ name = "Quantum Computing $stamp"; type = "TECHNICAL" } $adminToken
Check "admin adds a category" ($newSkill.Status -eq 201)
Check "duplicate category blocked (409)" ((Call POST "/api/admin/skills" @{ name = "Quantum Computing $stamp"; type = "TECHNICAL" } $adminToken).Status -eq 409)
Call DELETE "/api/admin/skills/$($newSkill.Body.data.id)" $null $adminToken | Out-Null
$rep1 = Call POST "/api/reports" @{ targetType = "DISCUSSION"; targetId = $d.Body.data.id; reason = "Spam"; details = "Testing the moderation queue" } $aaravToken
Check "student reports content" ($rep1.Status -eq 201)
Check "duplicate report blocked (409)" ((Call POST "/api/reports" @{ targetType = "DISCUSSION"; targetId = $d.Body.data.id; reason = "Spam" } $aaravToken).Status -eq 409)
$rl = Call GET "/api/admin/reports?status=OPEN" $null $adminToken
Check "admin sees the report with a preview" ($rl.Body.data.items.Count -ge 1 -and $rl.Body.data.items[0].targetPreview)
$res2 = Call PUT "/api/admin/reports/$($rl.Body.data.items[0].id)" @{ status = "RESOLVED"; removeContent = $true; note = "Removed" } $adminToken
Check "admin resolves and removes content" ($res2.Status -eq 200)
Check "removed discussion is gone (404)" ((Call GET "/api/discussions/$($d.Body.data.id)" $null $me).Status -eq 404)
$sus = Call PUT "/api/admin/students/$me2/suspend" $null $adminToken
Check "admin suspends the account" ($sus.Status -eq 200)
Check "suspended token stops working at once (401)" ((Call GET "/api/students/me" $null $me).Status -eq 401)
Check "suspended student hidden from search" ((Call GET "/api/students/search?q=Smoke" $null $aaravToken).Body.data.items.Count -eq 0)
Call PUT "/api/admin/students/$me2/activate" $null $adminToken | Out-Null
Check "reactivated account works again" ((Call GET "/api/students/me" $null (Login $email "Smoke Tester")).Status -eq 200)

Write-Host "`n=================================" -ForegroundColor Cyan
Write-Host ("Passed: {0}   Failed: {1}" -f $script:pass, $script:fail) -ForegroundColor $(if ($script:fail -eq 0) { "Green" } else { "Red" })
if ($script:fail -gt 0) { exit 1 }

package com.lumivance.app

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import com.lumivance.app.identity.IdentityExperienceActivity

class LauncherActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (isTaskRoot) {
            startActivity(Intent(this, IdentityExperienceActivity::class.java))
        }
        finish()
    }
}
